# MedFind Visual Refactor Changelog

All changes are strictly visual and structural. No backend logic, API contracts, database schema, seed data, authentication rules, or business logic were modified.

---

## Design System (`client/src/styles/tokens.css`, `client/src/index.css`, `client/src/components/ui/`)
- Added centralized design tokens in `client/src/styles/tokens.css`:
  - Primary deep teal scale (`#0F766E` / `--teal-50` through `--teal-900`)
  - Neutral slate scale (`--slate-50` through `--slate-900`)
  - Warm amber (`#F59E0B`) reserved for the single primary CTA per screen, plus light amber (`#FEF3C7` / `#92400E`) for Limited stock and Prescription review tags
  - Status colors with icon + text pairing: Confirmed (`#15803D`), Likely (`#1D4ED8`), Unverified (`#64748B`), Out of stock (`#B91C1C`)
  - Typography scale (`.mf-page-title`, `.mf-section-title`, `.mf-card-title`, `.mf-body`, `.mf-caption`) on 16px base Inter + Noto Sans Telugu
  - Consistent `8px` spacing scale, `12px` card radius, `8px` button radius, single `--shadow-subtle` token, and `1px` slate borders
- Built reusable UI components in `client/src/components/ui/`: `Button` (`primary`, `teal`, `secondary`, `ghost`, `danger`, loading/disabled states), `Card`, `Badge`, `Input`, `Select`, `Modal`, `ToastProvider`/`useToast`, `EmptyState`, `Skeleton`/`PharmacyCardSkeleton`/`DashboardSkeleton`, `PageHeader`, and `Layout`.

---

## Visual Changes by Page

### 1. Global Layout (`Header.tsx`, `SafetyBanner.tsx`, `Layout.tsx`, `DemoDataBadge.tsx`, `StatusBadge.tsx`)
- Upgraded `Header` to a two-tier layout inspired by the first design sample:
  - Tier 1: Deep teal-slate (`#0D3B38`) brand, `Demo data` banner, Telugu language toggle, and role/Sign-in controls.
  - Tier 2: Crisp white sub-navigation bar with primary links (`Find Medicines`, `Prescription Upload`, `History & Privacy`, plus role-specific `Pharmacy Portal`/`Admin`) and right-aligned `Hyderabad Pilot Hub` link.
- Wrapped routes in `Layout` providing consistent header, `<main id="main-content">`, and semantic `<footer>` safety disclaimer.
- Standardized header buttons and role badges using `Button` and `Badge`.
- Added `whitespace-nowrap` and `shrink-0` to `DemoDataBadge` so it never wraps awkwardly across lines on narrow viewports.
- Added dedicated amber-on-light-amber `Limited stock` pill alongside `Confirmed` when `stock.is_limited` is true, and enforced `whitespace-nowrap` + Telugu-safe `leading-[1.45]` on status badges.

### 2. Home & Search (`HomePage.tsx`, `MedicineSearchBar.tsx`)
- Added a full-bleed deep-teal hero section (`#0D3B38` → `#0F766E`) combining both sample layouts (no purple gradients):
  - Editorial headline with warm-amber accent period, catalog stats ticker (`60 MEDICINES · 15 DEMO PHARMACIES · 2 HR EXPIRY WINDOW · ENGLISH & తెలుగు`), and floating UI preview cards on desktop (`Full match · 3/3` + `Live Counter Stock Check` preview).
  - Floating white search dock containing `MedicineSearchBar` (`8px` radius, single warm-amber `Find Pharmacies` CTA) and quick sample chips, plus 3 underlined icon action links below the search dock.
  - 4-column trust metric strip (`60`, `15`, `2 hr`, `24/7`) and 3 structured feature cards below the hero.

### 3. Results & Multi-Medicine Match (`ResultsPage.tsx`, `PharmacyCard.tsx`, `PharmacyMap.tsx`)
- Replaced `bg-white/95 backdrop-blur` sticky filter bar with a solid white `Card` bar (no glassmorphism) using `Select` and `Button` primitives.
- Updated `PharmacyCard` layout so pharmacy titles, `Demo data` tags, `24/7`, and `Open now` badges align cleanly on both `375px` and `1440px`.
- Added a visual multi-medicine match progress bar (`X of Y available`) with `role="progressbar"` above the missing-items summary.
- Made `PharmacyMap` height viewport-adaptive (`h-[58vh]` on mobile, `calc(100vh - 280px)` bounded `460px–640px` on desktop).
- Wired `Report issue` submission to `useToast()`.

### 4. Live-Check Request (`LiveStockModal.tsx`)
- Rebuilt modal on the shared `Modal` primitive with Escape-key dismissal and focus/aria compliance.
- Replaced plain left border with connected step-node timeline indicators (`Sent`, `Delivered`, `Responded` / `Timed out`) using distinct icons and color+text states.

### 5. Prescription Upload (`PrescriptionUploadPage.tsx`)
- Replaced header with `PageHeader` (clean `Demo data` alignment).
- Styled consent panel, dashed upload dropzone, editable lines textarea, candidate confirmation checkboxes, `Prescription required: pharmacist review` badges, retention countdown `Badge`, `danger` delete button, and single warm-amber primary CTA.

### 6. Pharmacy Dashboard (`PharmacyDashboardPage.tsx`)
- Converted desktop layout to a **12-column sidebar layout**: sticky left sidebar (`lg:col-span-4`) housing Response Reliability & Business Hours controls, and main operations column (`lg:col-span-8`) housing Incoming Live Stock-Check Queue & Inventory.
- Converted the 60-medicine Inventory table to **responsive stacked cards below `md:`** (`375px`) and a clean table on desktop (`>= md`).
- Added `useToast()` notifications for responses, inventory toggles, and hour updates.

### 7. Admin Dashboard (`AdminDashboardPage.tsx`)
- Added `InfoTooltip` metric definitions to all 6 Pilot KPI cards.
- Converted both the **Pharmacy Verification Queue** and **Medicine Master & Schedule Data** tables to **responsive stacked cards below `md:`** (`375px`) so no horizontal column squishing occurs on mobile.
- Added `useToast()` notifications for verification, stale-reset, and feedback resolution actions.

### 8. Login & Privacy (`LoginPage.tsx`, `HistoryPrivacyPage.tsx`)
- Standardized centered `Card`, `PageHeader`, `Input`, `Button`, `Badge`, `EmptyState`, and `useToast()` across both pages.

---

## Royal Blue Theme & Dashboard Charts Update
- Switched primary brand palette across [tokens.css](file:///c:/Users/kasis/Desktop/Brainovision%20project/client/src/styles/tokens.css), [Header.tsx](file:///c:/Users/kasis/Desktop/Brainovision%20project/client/src/components/Header.tsx), [HomePage.tsx](file:///c:/Users/kasis/Desktop/Brainovision%20project/client/src/pages/HomePage.tsx), and all inner pages to deep navy (`#0B1C48`) + royal cobalt blue (`#1D4ED8` / `#2563EB`) matching the uploaded UI sample (preserving the 4 clinical stock status colors: green `#15803D`, blue `#1D4ED8`, slate `#64748B`, red `#B91C1C`, and amber `#92400E` on `#FEF3C7` for Limited/Rx/Demo badges).
- Added [Charts.tsx](file:///c:/Users/kasis/Desktop/Brainovision%20project/client/src/components/ui/Charts.tsx) (`DonutGauge`, `HorizontalBarChart`, `MiniColumnChart`) using responsive accessible SVGs:
  - **Home Hero Preview Cards:** Category distribution bar chart + 96% reply-rate donut gauge.
  - **Pharmacy Dashboard:** 30-day response rate donut gauge + live 60-medicine Inventory Status Distribution horizontal bar chart.
  - **Admin Dashboard:** Pilot Health & Verification charts (Avg Reply Rate & Fresh Stock Ratio donuts + Pharmacy Verification bars) and Catalog Schedule & Category Mix charts (OTC/Schedule H/H1 bars + Top Therapeutic Categories column chart).
