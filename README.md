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

| Sign-In Screen | Global Search (`Cmd/Ctrl + K`) |
| :---: | :---: |
| ![Login Screen](docs/screenshots/login.png) | ![Global Command Palette](docs/screenshots/command-palette.png) |

---

## Features

- **Desktop-grade minimal File Manager** — fixed sidebar, dead-center pill search bar, responsive card grid, crisp 1px borders, and zero clutter.
- **Dual Theme (Light & Dark)** — airy off-white canvas (`#F7F7F5`) by default and Obsidian Noir (`#121110`) dark mode, persisted in `localStorage`.
- **MHADA Stage Tags** — classify documents by workflow stage (`Work Order`, `Technical Sanction`, `B-1 Agreement`, `BOQ / Estimate`, `R.A. Bills`, `Site Photos`) during upload or inline on each card, synced to Drive `appProperties`, with a stage filter pill bar inside Work views.
- **Work Status & Quick Metadata** — track optional **Status** (`Sanctioned`, `In Progress`, `Billed`, `Completed`), **Financial Year** (`2026-27`), and **Estimated Cost** (`₹12.5 Lakhs`) on every Work card, update status inline, and filter works by status.
- **Global Instant Search (`Cmd/Ctrl + K`)** — Command Palette searching instantaneously across all MLAs, Work IDs/Names, and Document filenames in IndexedDB.
- **Multi-File Drag-and-Drop & Mobile Camera Scan** — batch upload multiple files with live progress tracking, plus a **Take Photo** button (`capture="environment"`) that saves timestamped photos (`Site_Photo_YYYY-MM-DD_HHMM.jpg`) auto-tagged as `Site Photos`.
- **One-Click ZIP Export & Drive Link Sharing** — bundle all files in a work folder into `[WorkID]_[WorkName].zip` via `jszip` (fetching uncached Drive files if online) and copy the Google Drive folder URL to the clipboard.
- **Offline Upload Queue** — queues folders, files, and metadata edits in IndexedDB (`pendingUploads`, schema v2) with a subtle `Pending Sync` badge when offline or on network failure, automatically flushing on reconnect or via **Sync Now**.
- **Gemini Structure Import & Copy Prompt** — includes a one-click **Copy Prompt** box for Gemini to turn any Excel or PDF work sheet into an importable `.json` file; uploading (or pasting) it creates all MLA/Work folders (merging duplicates cleanly) and adds a formatted, in-app viewable `Work_Details_[WorkID].txt` file inside each work folder.
- **Biometric Vault Lock (Touch ID / Fingerprint + Password)** — lock the local archive using WebAuthn platform authenticators (MacBook Touch ID, iPhone Face ID/Touch ID, Android Fingerprint) with a salted PBKDF2-SHA256 password fallback, opening your cached local vault directly without repeating Google login.
- **In-App Document Viewer** — previews PDFs, images, and text files (`Work_Details_*.txt`) directly from local Blob URLs (with Drive preview fallback for remote files), plus download actions for spreadsheets and documents.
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
