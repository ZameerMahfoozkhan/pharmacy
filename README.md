# Aarogya Medicos — Pharmacy Website Template by Zamify

A fast, lightweight, bilingual (English + Hindi) static website template built with **HTML5, CSS3, Vanilla JavaScript, JSON, Lucide Icons, and QRCode.js**. Designed by [Zamify](https://zamify.online) to help independent medical store owners across Uttar Pradesh present public pharmacy disclosures—drug licence particulars, registered pharmacist details, published medicine availability, and counter QR access—clearly and affordably.

> **Important Note:** This repository ships in **Demonstration Mode** (`"demoMode": true`) featuring the fictional pharmacy **Aarogya Medicos**. All sample drug licence numbers, pharmacist profiles, addresses, and inventory items are illustrative placeholders.

---

## Key Features

- **100% Static & Framework-Free:** Zero backend, database, login, or build pipeline required. Runs directly on Vercel, Netlify, Cloudflare Pages, GitHub Pages, or shared hosting.
- **Centralized JSON Configuration (`data/pharmacy-config.json`):** Customize brand identity, colors, address, phone/WhatsApp, Google Maps, multiple Form 20/21 licences, multiple registered pharmacists, images, and SEO flags from one file.
- **Bilingual UI (`data/translations.json`):** Instant English / Hindi switcher persisted via `localStorage` with `Noto Sans Devanagari` typography, preserving medicine brand names, generics, and registration numbers accurately.
- **Searchable Medicine Inventory (`data/medicines.json`):** 92 illustrative entries with instant search (medicine name, brand, generic, manufacturer), category & availability filtering, Rx/OTC filter tabs, A–Z sorting, pagination, mobile compact list rows, and optional Hospital Pharmacy columns (`hospitalPharmacyMode`).
- **Authentic Stock Date Integrity:** Displays the exact `lastConfirmedDate` without faking update timestamps, and flags a neutral >7-day review warning on live deployments when stock confirmation ages.
- **Optional Google Sheets CSV Integration:** Configurable read-only CSV URL with safe RFC-4180 parsing, HTML escaping, and automatic fallback to local `data/medicines.json`.
- **QR Code & A5 Printable Counter Display:** High-contrast canvas QR generator pointing to the live or canonical URL, one-click branded PNG download, and a print-ready `print-qr.html` A5 counter poster.
- **Static SEO Injector (`tools/build-site.py`):** Zero-dependency Python script that compiles `pharmacy-config.json` metadata, canonical URLs, `robots.txt`, `sitemap.xml`, and `Pharmacy` JSON-LD schema into static HTML for production deployments.

---

## Project Structure

```text
medical-store/
├── index.html                  # Main single-page pharmacy website (14 ordered sections)
├── medicines.html              # Complete searchable & paginated inventory page
├── privacy-policy.html         # Honest static-site privacy policy
├── disclaimer.html             # Medical, stock & regulatory disclosure disclaimer
├── print-qr.html               # Print-ready A5 pharmacy counter QR poster
├── 404.html                    # Custom 404 page
├── robots.txt                  # Crawler directives (auto-updated by build-site.py)
├── sitemap.xml                 # XML sitemap (auto-updated by build-site.py)
├── vercel.json                 # Security headers & cache rules for Vercel
├── assets/
│   ├── css/
│   │   ├── style.css           # Core theme variables, layout & components
│   │   ├── responsive.css      # Mobile & tablet breakpoints (320px–1440px)
│   │   └── print.css           # A5 print layout rules
│   ├── js/
│   │   ├── vendor/
│   │   │   ├── lucide-icons.js # Lightweight official Lucide SVG icon subset
│   │   │   └── qrcode.min.js   # MIT-licensed QR matrix generator
│   │   ├── config.js           # Config loader, theme tokens, safe URL/HTML utils
│   │   ├── language.js         # EN/HI translation engine + localStorage persistence
│   │   ├── inventory.js        # JSON + Google Sheets CSV inventory controller
│   │   ├── qr-code.js          # QR rendering + PNG export
│   │   └── main.js             # Section renderers, drawer, scroll-spy & FAQ accordion
│   ├── icons/                  # SVG/PNG favicons & Apple touch icon
│   └── images/                 # SVG logos, OG share card & AVIF/WebP/JPG photography
├── data/
│   ├── pharmacy-config.json    # Master store configuration
│   ├── medicines.json          # Sample medicine inventory & metadata
│   └── translations.json       # English & Hindi dictionary
└── tools/
    └── build-site.py           # Optional Python static metadata & SEO injector
```

---

## Local Preview

Because browsers restrict `fetch()` requests over `file://`, run any static HTTP server from the project root:

```bash
# Python 3
python -m http.server 8080
```

Then open `http://localhost:8080/` in your browser.

---

## Optional Google Sheets Inventory Setup

1. Create a Google Sheet with columns: `Medicine Name`, `Generic Name`, `Strength`, `Category`, `Availability`, `Requires Prescription` (and optional `Manufacturer`, `Pack Size`, `PTR`, `PTC`, `Last Updated`).
2. In Google Sheets, select **File -> Share -> Publish to web -> CSV**.
3. Open `data/pharmacy-config.json` and set:
   - `"source": "google_sheets"`
   - `"googleSheetsCsvUrl": "https://docs.google.com/spreadsheets/d/e/.../pub?output=csv"`
   - `"lastConfirmedUpdate": "YYYY-MM-DD"`
4. If the sheet cannot be reached, the website automatically falls back to `data/medicines.json` and notifies visitors.

---

## Deployment Instructions

### Vercel / Netlify / Cloudflare Pages
1. Push the folder to GitHub/GitLab or drag-and-drop into Netlify/Cloudflare Pages.
2. No build command is strictly required (output directory is `.`).
3. If using `tools/build-site.py`, set build command to `python3 tools/build-site.py --out dist` and output directory to `dist` (note: on Vercel, copy `vercel.json` or build in-place `python3 tools/build-site.py`).

### Traditional Shared Hosting (cPanel / Apache / Nginx)
Upload all files directly to `public_html/`. Ensure HTTPS is enabled via Let's Encrypt or your host's SSL panel.

---

## Zamify Client Replication Workflow (Onboarding a New Pharmacy)

Follow these 14 steps to launch a verified client store without touching core CSS or JS:

1. **Duplicate the template repository** for the new client pharmacy.
2. **Edit `data/pharmacy-config.json`** with the store's legal name, trade name, and tagline.
3. **Replace branding assets** in `assets/images/logo.svg`, `logo-dark.svg`, `logo-mobile.svg`, `og-share.png`, and `assets/icons/`.
4. **Replace photographs** in `assets/images/` (`hero-pharmacy.webp`, `about-pharmacy.webp`, and the pharmacist's real portrait).
5. **Add verified drug licence details** (`licences.holderName`, Form 20/21 numbers, issuing authority, premises address, and optional `documentPreview.url`).
6. **Add registered pharmacist details** inside the `pharmacists` array (name, qualification, State Pharmacy Council registration number, availability).
7. **Import the store's medicine inventory** into `data/medicines.json` (and update `metadata.lastConfirmedDate`) or connect a published Google Sheets CSV.
8. **Configure verified contact & location details** (`phone`, `phoneDisplay`, `whatsapp`, `email`, `hours`, `googleMapsUrl`, `googleMapsEmbedUrl`).
9. **Apply brand colors** in `branding.colors` inside `data/pharmacy-config.json`.
10. **Disable demonstration mode** by setting `"demoMode": false`.
11. **Enable production SEO** by setting `"seo.enableIndexing": true` and `"website.canonicalUrl"` to the client's real domain, then run `python tools/build-site.py`.
12. **Deploy** to the client's domain or subdomain over HTTPS.
13. **Verify the live QR code** generated in `#qr-section` points to the production URL.
14. **Open `print-qr.html` and print the A5 counter display** for lamination at the pharmacy desk.
