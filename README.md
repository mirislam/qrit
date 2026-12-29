# QR it — Free SaaS QR Code Generator

A modern, vibrant full-stack web SaaS application for generating, customizing, saving, and downloading QR codes.

## Demo & Screenshots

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

## Features

- **Google Authentication (Firebase Auth)** — Login required to prevent abuse (free service, no billing).
- **Vibrant Light & Dark Mode** — Follows your system preference automatically with a persistent toggle and zero FOUC.
- **Rich QR Presets** — `URL`, `Text`, `Wi-Fi`, `Email`, and `Phone`.
- **Custom Logo Embedding** — Drag-and-drop or browse an optional logo image (PNG/JPG/WebP/GIF/SVG, up to 2 MB) with automatic High (`H`) error correction and adjustable size.
- **Vibrant Styling & Exports** — Preset color palettes, linear gradients, custom colors, module shapes (`Square`, `Rounded`, `Dots`), and crisp **1024×1024 PNG** + **vector SVG** downloads.
- **50 Active Saved QR Codes** — Stored in **MySQL** (metadata + history) and the **local filesystem** (`server/storage/`). Deleting an older QR code immediately frees up a slot.
- **Generation History** — Logs every `created`, `downloaded`, and `deleted` action with quick re-download links for active codes.
- **Google AdSense Top Banner** — Responsive top ad banner powered by `VITE_ADSENSE_CLIENT` and `VITE_ADSENSE_SLOT` (renders a clean placeholder until configured).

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
    └── src/
```

## Prerequisites

- **Node.js** v20+ (tested on v24)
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

> The server automatically creates the `qr_it` database and tables (`users`, `qr_codes`, `generation_history`) on startup. You can also run `server/schema.sql` manually if your DB user doesn't have `CREATE DATABASE` privileges.

### 3. Configure Frontend (`client/.env`)

```bash
cp client/.env.example client/.env
```

Add your Firebase Web App config (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`).

Optionally add Google AdSense IDs (`VITE_ADSENSE_CLIENT`, `VITE_ADSENSE_SLOT`) to replace the placeholder banner with live ads.

### Local Testing Without Firebase Credentials

If you want to preview the full app immediately against your local MySQL before configuring Firebase:

1. Set `DEV_AUTH_BYPASS=true` in `server/.env`.
2. Set `VITE_DEV_AUTH_BYPASS=true` in `client/.env`.

**Never enable `DEV_AUTH_BYPASS` in production.**

## Running Locally

Start both the backend (`http://localhost:4000`) and frontend (`http://localhost:5173`):

```bash
npm run dev
```

## Production Build

```bash
npm run build
npm run start
```

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
