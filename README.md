# QR it — Free SaaS QR Code Generator

Create and download static QR codes without an account. Sign in with Google to save designs, re-download files and review account history.

[Launch configuration and verification](docs/Launch.md) · [Source audit](docs/Sprint_0_Findings.md) · [Implementation decision](docs/ADR_001_Guest_Exports.md) · [Sprint 1 verification](docs/Sprint_1_Verification.md)

## Demo & Screenshots

![Guest generator with eight presets and a live QR preview](docs/media/launch/home.png)

[Mobile Wi-Fi generator in dark mode](docs/media/launch/wifi.png)

<details>
<summary>Earlier recordings and screenshots of the original signed-in workflow</summary>

### End-to-End Walkthrough

![QR it Walkthrough Demo](docs/media/demo-walkthrough.gif)

### Live Style, Color & Logo Customization

![QR it Style Customization Demo](docs/media/demo-styles.gif)

### Screenshots

| Generator (Light Mode) | Generator (Dark Mode) |
| --- | --- |
| ![Generator Light Mode](docs/media/generator-light.png) | ![Generator Dark Mode](docs/media/generator-dark.png) |

| My Saved QR Codes (50-slot quota) | Generation History |
| --- | --- |
| ![My Saved QR Codes](docs/media/saved-codes.png) | ![Generation History](docs/media/history.png) |

| Google Sign-In Gate |
| --- |
| ![Google Sign-In Gate](docs/media/login-gate.png) |

</details>

## Features

- **Google Authentication (Firebase Auth)** — Required for account features only. Signing in does not automatically save your draft.
- **Vibrant Light & Dark Mode** — Follows your system preference automatically with a persistent toggle and zero FOUC.
- **QR presets** — URL, text, Wi-Fi, email, phone, vCard, SMS and WhatsApp chat. Design templates cover guest networks, business cards, posters, menus and public review links.
- **More export options** — Download 512, 1024 or 2048 px PNGs, print just the code, or copy and share images on supported devices. Account saves keep the 1024 px PNG and vector SVG.
- **Custom Logo Embedding** — Drag-and-drop or browse an optional logo image (PNG/JPG/WebP/GIF/self-contained SVG, up to 2 MB and 4096 × 4096 pixels, converted to a static PNG crop) with automatic High (`H`) error correction and adjustable size.
- **Vibrant Styling & Exports** — Preset color palettes, linear gradients, custom colors, module shapes (`Square`, `Rounded`, `Dots`), and crisp **1024×1024 PNG** + **vector SVG** downloads.
- **50 Active Saved QR Codes** — Stored in **MySQL** (metadata + history) and the **local filesystem** (`server/storage/`). Deleting an older QR code immediately frees up a slot.
- **Generation History** — Shows the latest 200 account creates, server downloads and deletes, with re-download links for active codes. Quick downloads do not create events.
- **Drafts and privacy** — Refreshing or signing out clears unsaved edits. Save sends the title, content, style, images and optional logo crop to the account backend. Wi-Fi saves require confirmation because the payload and images contain the network details. Anyone with the QR code may read them. Deleting a code keeps account history. New Wi-Fi history entries omit the submitted title and payload.
- **Ads** — The optional AdSense component and configuration remain available for later review. The editor loads no ad script or placeholder.

## Project Structure

```text
QR_it/
├── package.json        # Root scripts (dev, build, install:all)
├── server/             # Express + TypeScript + MySQL + Firebase Admin + local storage
│   ├── schema.sql      # Reference MySQL schema (auto-created on server boot)
│   ├── .env.example
│   └── src/
└── client/             # React 19 + Vite + TypeScript + Tailwind CSS v4
    ├── .env.example
    ├── site/           # Static page content, metadata and Vite generation
    └── src/
```

## Prerequisites

- **Node.js** v24.12+ recommended for the locked dependencies. Local checks also passed on v24.3 with an npm engine warning.

For guest-only development, install dependencies and run `npm run dev:client`. Account features additionally require the following services.

- **MySQL** 8.0+ running locally or remotely
- A **Firebase project** with **Authentication → Google** enabled

## Setup

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Configure Backend (`server/.env`)

```bash
cp server/.env.example server/.env
```

Update your MySQL credentials (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) and Firebase Admin credentials (either `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` or `GOOGLE_APPLICATION_CREDENTIALS`).

> The server attempts to create the database and tables (`users`, `qr_codes`, `generation_history`) on startup. Both bootstrap and `server/schema.sql` issue CREATE DATABASE. Verify grants and check `/api/health` separately from process startup.

### 3. Configure Frontend (`client/.env`)

```bash
cp client/.env.example client/.env
```

Add your Firebase Web App config (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`).

### Local Testing Without Firebase Credentials

If you want to preview the full app immediately against your local MySQL before configuring Firebase:

1. Set `DEV_AUTH_BYPASS=true` in `server/.env`.
2. Set `VITE_DEV_AUTH_BYPASS=true` in `client/.env`.

Use `npm run dev` for this mode. The API binds to loopback and requires the development bearer token sent by the client. Disable both flags before building or starting production. The Vite build rejects the client flag and the API refuses bypass outside development.

## Running Locally

Run both the backend (`http://127.0.0.1:4000`) and frontend (`http://localhost:5173`) together.

```bash
npm run dev
```

## Verification

`npm test` builds and typechecks the projects with client Firebase, ads and bypass disabled for testing. It uses Playwright Core with an installed Google Chrome, jsQR for independent decoding, and synthetic API identities. Set `QR_TEST_MYSQL_SOCKET` to a disposable local MySQL 8 socket for the database integration test. It uses a temporary schema with local root access and no password. Without the variable, that test is skipped. Never point it at a shared or production database.

## Production Build

The build defaults to `https://qrit.snjent.com` for canonical URLs, social links and the sitemap. Express serves the generated `client/dist/` pages and protected API on the same origin. See [launch checks](docs/Launch.md) for hosting, optional verification tokens, tests and rollback. Usage reporting stays off by default.

```bash
npm run build
npm run start
```

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

## Docker deployment

The Ubuntu launcher reads `/etc/qrit/server.env`. See the examples for
[local and remote MySQL](deploy/ubuntu/README.md#mysql-on-the-same-host-or-a-remote-host),
[persistent QR storage](deploy/ubuntu/README.md#saved-files-and-storage_dir)
and [Firebase Admin credentials](deploy/ubuntu/README.md#firebase-admin-sdk).

See the [Ubuntu installation, systemd startup and image publishing guide](deploy/ubuntu/README.md).
