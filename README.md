# Jabel Admin Dashboard (Tijara Plus)

The administrative control panel for **Jabel**, built on the **Tijara Plus** platform with Vue 3, Vite, and Tailwind CSS. This SPA manages the Jabel e-commerce store and mobile application.

## Key Features & Modules

- **Dashboard & Analytics**: Interactive overview and reporting powered by Chart.js.
- **Catalog Management**:
  - Categories, Brands, and Add-ons
  - Attributes & Values (including reusable attribute templates)
  - Products with variant builder/matrix and built-in image cropping
- **Inventory Management**: Stock overview and per-product inventory tracking.
- **Orders & Finance**: Orders management with printable invoices, Returns workflow, Payments, and Financial Reports.
- **Marketing & Content**:
  - Discount Codes and Offers
  - Sliders with banner animations
  - Blog Posts and Blog Categories
  - News Bar Lines and Site Images
  - Integrations / Data Feeds export
- **Customers & Engagement**: Customer profiles and wallet management, Reviews, and Messages.
- **Locations**: City management (with branch/area/shipping-rate views preserved for future backend enablement).
- **Settings**:
  - **General & Website**: General, Homepage, Product Tabs, Commerce, Contact, Location, Branding, SEO, About, Status, and Preview
  - **Mobile App**: Splash screen, Loading screen, Currency, and mobile-specific Homepage, Product Tabs, and Branding
  - **Legal Pages**: Privacy Policy, Terms & Conditions, Returns Policy, and FAQ
- **Administration & Security**:
  - Admin user management and role/permission-based access control (RBAC)
  - CSP-safe Vue I18n (JIT compilation, no `unsafe-eval`)
  - Bilingual Arabic (`RTL`) and English (`LTR`) interface
  - Bulk actions and drag-and-drop reordering
  - Firebase Cloud Messaging (Web Push notifications)

## Tech Stack

- **Framework**: Vue 3 (`<script setup>`)
- **Build Tool**: Vite 7
- **Styling**: Tailwind CSS v4 (PostCSS / Autoprefixer)
- **Routing**: Vue Router 4
- **Localization**: Vue I18n 9 (JIT mode)
- **HTTP Client**: Axios
- **Charts**: Chart.js 4
- **Sanitization**: DOMPurify
- **Notifications**: Firebase 13 (Web Push / Service Worker)
- **Icons**: Font Awesome Free 7

## Project Structure

```text
dashboard/
├── public/                 # Static assets, .htaccess, firebase-messaging-sw.js, fonts, brand assets
├── scripts/                # Utility scripts (e.g., attribute English sync)
├── src/
│   ├── application/        # Application services / use-cases (catalog, inventory, orders, admins, locations, news lines)
│   ├── assets/             # Icons, SVGs, CSS (locations, banner animations)
│   ├── components/         # Reusable UI components (AppLayout, editors, pickers, modals, bulk bar)
│   ├── composables/        # Vue composables (auth access, i18n, theme, bulk selection, drag reorder, image crop, routes)
│   ├── config/             # Axios instance, interceptors, timeouts, and API base configuration
│   ├── domain/             # Domain models, rules, and helpers (admins, catalog, addons, offers, orders, blog, brands, etc.)
│   ├── i18n/               # Arabic/English translations and localization config
│   ├── infrastructure/api/ # Tijara Plus admin API adapters
│   ├── router/             # Route definitions, lazy loading, and RBAC navigation guards
│   ├── services/           # Supporting services (settings, legal pages, blog, returns, attributes)
│   ├── store/              # Auth state store
│   ├── utils/              # Security, formatting, money, pagination, sanitization, image crop, and Meta Pixel helpers
│   └── views/              # Lazy-loaded admin views/screens
├── .env.example            # Template for environment variables
├── vercel.json             # Vercel build, API rewrites, CSP/security & cache headers
└── vite.config.js          # Vite config, JIT i18n flag, dev proxy, and chunking
```

## Prerequisites & Local Setup

- **Node.js** (LTS recommended) and **npm**

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `VITE_API_BASE_URL` (defaults to the Tijara Plus staging API in `.env.example`) and, if using web push notifications, the `VITE_FIREBASE_*` keys. Never commit `.env.local` or real credentials.

3. Start the development server:
   ```bash
   npm run dev
   ```
   The dev server runs on `http://localhost:5174` and proxies `/api`, `/storage`, and `/public/storage` to `https://backend-tijara-plus-stage.be-kite.com`.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite development server on port `5174` |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint across the project |
| `npm run test` | Run Node unit/QA tests (requires the sibling `../tests/` directory from the parent monorepo workspace) |
| `npm run check` | Run `lint`, `test`, and `build` |

> **Note:** In standalone checkouts of this dashboard repository without the parent monorepo `../tests/` folder, `npm run test` and `npm run check` will not find the test files. Use `npm run lint && npm run build` to verify standalone builds.

## Deployment

- **Vercel** (`vercel.json`):
  - Builds with `npm run build` and serves `dist/`.
  - Proxies `/api/*`, `/storage/*`, and `/public/storage/*` to the backend and falls back all SPA routes to `/index.html`.
  - Sets security headers including strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS`.
  - Applies `no-store` cache headers on `/admin/*` and `/index.html`, and immutable long-term caching on `/assets/*` and `/fonts/*`.
  - Set `VITE_API_BASE_URL` and any required `VITE_FIREBASE_*` variables in your hosting environment.
  - Note: automatic deploys from `main` are currently disabled in `vercel.json` (`git.deploymentEnabled.main: false`).
- **Apache / Static Hosting** (`public/.htaccess`):
  - Included in the build output for SPA routing and static server configuration.
