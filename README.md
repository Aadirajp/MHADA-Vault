<p align="center">
  <img src="public/mhada-vault-icon.png" alt="MHADA Vault" width="96" height="96" />
</p>

<h1 align="center">MHADA Vault</h1>

<p align="center">
  A minimal, offline-first Progressive Web App for organizing and viewing MHADA work documents.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-1C1B18?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
  <img src="https://img.shields.io/badge/Vite-6-1C1B18?style=flat-square&logo=vite&logoColor=FFD62E" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-1C1B18?style=flat-square&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/IndexedDB-idb-0F766E?style=flat-square" alt="IndexedDB" />
  <img src="https://img.shields.io/badge/PWA-Installable-D9621F?style=flat-square" alt="PWA" />
  <img src="https://img.shields.io/badge/Google_Drive-API_v3-0F766E?style=flat-square&logo=googledrive&logoColor=white" alt="Google Drive API v3" />
</p>

<p align="center">
  <a href="https://mhada-vault.vercel.app"><strong>Live Demo: https://mhada-vault.vercel.app</strong></a>
</p>

---

## Interface Preview

| Light Mode — Work Folder Grid | Dark Mode — Document Archive |
| :---: | :---: |
| ![Light Mode Work Folder Grid](docs/screenshots/light-folders.png) | ![Dark Mode Work Documents View](docs/screenshots/dark-documents.png) |

| Sign-In Screen | Light Mode — MLA Root Grid |
| :---: | :---: |
| ![Login Screen](docs/screenshots/login.png) | ![Light Mode MLA Folders](docs/screenshots/light-mlas.png) |

---

## Features

- **Desktop-grade minimal File Manager** — fixed sidebar, dead-center pill search bar, responsive card grid, crisp 1px borders, and zero clutter.
- **Dual Theme (Light & Dark)** — airy off-white canvas (`#F7F7F5`) by default and Obsidian Noir (`#121110`) dark mode, persisted in `localStorage`.
- **Offline-first Dual Storage** — stores folder metadata and file `Blob`s locally in IndexedDB (`idb`) for instant offline opening.
- **Optional Google Drive Mirroring** — signs in via Google Identity Services (`VITE_GOOGLE_CLIENT_ID`), mirrors folder creation and uploads to a dedicated `MHADA Vault` Drive folder via REST API v3, and caches opened Drive files locally.
- **Smart Document Classification** — filters work documents into `All Documents`, `PDFs`, `Excel Sheets`, `Images`, and `Other Files` with live counts.
- **In-App Document Viewer** — previews PDFs and images directly from local Blob URLs (with Drive preview fallback for remote files), plus clean metadata and download actions for spreadsheets/documents.
- **Drag-and-Drop Uploads** — drop files straight onto any open Work folder.
- **Installable PWA** — configured with `vite-plugin-pwa` (`registerType: 'autoUpdate'`, standalone display, icons) and a sidebar `Install App` button wired to `beforeinstallprompt`.

---

## Folder Hierarchy

```text
MHADA Vault/
└── [MLA Name]/
    └── [Work ID/Number] - [Name of Work]/
        ├── Sanction_Order.pdf          # PDFs
        ├── BOQ_Estimate.xlsx           # Excel Sheets
        ├── Site_Inspection.png         # Images
        └── Work_Order_Draft.docx       # Other Files
```

---

## Local Setup

```bash
git clone https://github.com/Aadirajp/MHADA-Vault.git
cd MHADA-Vault
npm install
npm run dev
```

Build for production and preview locally:

```bash
npm run build
npm run preview
```

---

## Google Drive OAuth Setup (`.env`)

MHADA Vault works immediately in **Local Vault Mode** without any configuration. To enable Google Drive v3 sync:

1. Open [Google Cloud Console → APIs & Services](https://console.cloud.google.com/apis/library) and enable the **Google Drive API**.
2. Go to **OAuth consent screen** and configure the `https://www.googleapis.com/auth/drive` scope.
3. Under **Credentials**, create an **OAuth 2.0 Client ID** (Web application).
4. Add your local dev origin (e.g., `http://localhost:5173`) and deployed Vercel origin to **Authorized JavaScript origins**.
5. Copy `.env.example` to `.env` and set your client ID:

```bash
cp .env.example .env
```

```env
VITE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
```

Add the same `VITE_GOOGLE_CLIENT_ID` variable in your Vercel project settings to enable Google Sign-In in production.

---

## Tech Stack

- **React 18** + **Vite 6**
- **Tailwind CSS 3** + **Lucide React**
- **`idb`** (IndexedDB wrapper for offline-first metadata & blob caching)
- **Google Identity Services** & **Google Drive REST API v3**
- **`vite-plugin-pwa`** (Workbox service worker & web manifest)
