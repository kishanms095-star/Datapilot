# DataPilot — Intelligent CSV Analytics & Data Intelligence Platform

> **Turn Raw Data Into Smart Decisions.**
> "Upload your data. Discover insights. Make better decisions."

DataPilot is a modern, browser-based SaaS CSV & Excel analytics platform built with **React, TypeScript, Vite, Tailwind CSS, PapaParse, SheetJS (xlsx), and Recharts**. It transforms raw CSV and Excel files into structured statistical insights, data-quality audits, interactive charts, and cleaned downloadable datasets — all directly in your browser with no backend required.

---

## Problem Statement

Business analysts, students, founders, and non-technical teams frequently receive raw CSV exports full of missing values, duplicate rows, inconsistent spacing, mixed date formats, and unformatted numbers. Cleaning and summarizing these files normally requires spreadsheet formulas or programming scripts.

## Objectives

- Deliver an intuitive, SaaS-quality analytics dashboard that runs completely client-side.
- Automatically parse, validate, and profile CSV datasets using PapaParse.
- Generate accurate numeric and categorical statistics with zero hardcoded values.
- Detect and visualize data-quality issues with actionable recommendations.
- Provide safe, reversible data-cleaning tools on a separate working copy.
- Export original, cleaned, or filtered CSV files plus printable HTML summary reports.

---

## Key Features

- **Login, Sign Up & Admin Console**: Email ID authentication with a minimum 8-character password (salted SHA-256 hashing via Web Crypto API). Includes a one-time **Admin Setup** flow so the owner can configure an Admin account and inspect all registered users, login history (success, failed, sign-up, logout), and uploaded files across the workspace.
- **Persistent File Library (`My Files`)**: Every uploaded CSV and Excel file (along with its cleaned working copy, cleaning log, and type overrides) is automatically saved in browser IndexedDB under the user's account so previous files and their statistical analysis reports can be reopened anytime.
- **CSV & Excel Upload & Validation**: Drag-and-drop or file picker supporting `.csv`, `.tsv`, `.xlsx`, and `.xls` files up to **25 MB / 250,000 rows**. Handles empty files, missing headers, duplicate header names, inconsistent row lengths, quoted newlines/commas, UTF-8 BOM, and Unicode characters gracefully.
- **Automatic Dataset Analysis**: Detects record counts, column types (`numeric`, `categorical`, `date`, `boolean`, `text`, `empty`), ID-like columns, missing values, duplicates, and unique counts. Users can manually inspect and override inferred types.
- **Statistical Engine**: Computes Sum, Average, Median, Minimum, Maximum, Standard Deviation, IQR outliers, and valid/invalid counts for numeric columns, plus frequency distributions for categorical columns.
- **Interactive Visualizations (Recharts)**: Bar, Line, Area, Pie, and Numeric Distribution (Histogram) charts with dynamic column selectors, sum/average/count aggregation, tooltips, legends, and smart empty states.
- **Data Explorer**: Responsive, paginated data table with global search, column filters, numeric-aware ascending/descending sorting, adjustable rows per page, invalid-cell highlighting, and filtered CSV export.
- **Data Quality & Safe Cleaning**: Weighted Data Quality Score (Completeness, Uniqueness, Validity, Consistency) with rule-based recommendations. Cleaning operations include removing duplicates, removing empty rows/columns, trimming whitespace, filling missing values (mode/mean/median/custom), and standardizing text casing — always applied to a separate working copy with audit history and one-click **Reset to Original**.
- **Rule-Based Intelligent Insights**: Generates observations and recommendations clearly separated by kind and grounded strictly in the uploaded dataset.
- **Export & Reporting**: Download original CSV, cleaned CSV, filtered CSV (RFC 4180 escaped with UTF-8 BOM), or a standalone printable HTML summary report (with Print / Save as PDF support).
- **Light & Dark Themes**: Persisted locally via `localStorage` alongside recent dataset metadata (file contents are never saved without consent).
- **Built-in Sample Dataset**: Includes `public/sample-sales-data.csv` with realistic retail orders, Unicode names, quoted fields, deliberate missing values, duplicates, invalid numeric entries, and mixed casing/whitespace to demonstrate all platform capabilities immediately.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 6 |
| Styling | Tailwind CSS v4, custom CSS transitions |
| CSV & Excel Parsing | PapaParse, SheetJS (`xlsx`) |
| Charts | Recharts |
| Icons | Lucide React |
| Storage | IndexedDB (users, login logs, uploaded files) + `localStorage` (session ID, UI preferences & metadata) |
| Security | Web Crypto API (salted SHA-256 password hashing) |

---

## Project Structure

```text
Datapilot/
├── public/
│   └── sample-sales-data.csv
├── src/
│   ├── components/
│   │   ├── Charts.tsx
│   │   ├── ConfirmModal.tsx
│   │   ├── DataQuality.tsx
│   │   ├── DataTable.tsx
│   │   ├── FileUpload.tsx
│   │   ├── Header.tsx
│   │   ├── InsightPanel.tsx
│   │   ├── Sidebar.tsx
│   │   ├── StatCard.tsx
│   │   └── Toast.tsx
│   ├── pages/
│   │   ├── AdminPanel.tsx
│   │   ├── Analytics.tsx
│   │   ├── Dashboard.tsx
│   │   ├── DataExplorer.tsx
│   │   ├── DataQualityPage.tsx
│   │   ├── ExportReports.tsx
│   │   ├── LoginPage.tsx
│   │   ├── MyFilesPage.tsx
│   │   └── Settings.tsx
│   ├── types/
│   │   └── index.ts
│   ├── utils/
│   │   ├── authService.ts
│   │   ├── csvExporter.ts
│   │   ├── csvParser.ts
│   │   ├── dataAnalyzer.ts
│   │   ├── dataCleaner.ts
│   │   ├── database.ts
│   │   └── sampleData.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js 18+ (tested with Node v24.15.0)
- npm 9+

### Installation

```bash
git clone <your-repo-url>
cd Datapilot
npm install
```

### Run Locally

```bash
npm run dev
```

Open `http://localhost:5173` in your browser. Click **Try Sample Dataset** to explore immediately or upload any `.csv` file.

### Production Build

```bash
npm run build
npm run preview
```

---

## Privacy & Limits

- All accounts, login logs, and uploaded CSV/Excel files are stored locally inside this browser's **IndexedDB** — no data leaves your device.
- Passwords are salted and hashed with **SHA-256 (Web Crypto API)** and never stored in plaintext.
- To share login logs across multiple computers/phones over the internet, connect a backend database such as Supabase or Firebase.
- Processing limits: up to **25 MB** per file and **250,000 rows** (with pagination and chart downsampling automatically active for large datasets).

---

## Future Enhancements

- Multi-file comparison and join operations
- Dedicated Web Worker offloading for very large CSV parsing
- Custom calculated columns / formula builder
- Direct PDF export using client-side rendering
- Saved chart dashboards & shareable workspace snapshots

---

## License

MIT
