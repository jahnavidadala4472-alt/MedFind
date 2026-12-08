# MedFind UI & Visual Audit (Step 1)

**Date:** 2026-12-07  
**Baseline Test Run (`npm.cmd test`):** **10/10 passing** (360.79 ms) across `normalize.test.ts`, `stockStatus.test.ts`, and `ranking.test.ts`.  
**Baseline Screenshots:** Saved at `375px` and `1440px` in `docs/before/` (16 screenshots across all 8 views/states).

---

## 1. Inventory of Existing Pages & Components

### Pages (`client/src/pages/`)
1. `HomePage.tsx` (`/`) — Hero search card, quick search chips, 3-medicine preset button, 3 feature cards.
2. `ResultsPage.tsx` (`/results`) — Sticky search/filter bar, mobile List/Map toggle, 12-column desktop split list + Leaflet map, Smart Fallback notice, `LiveStockModal` trigger.
3. `PrescriptionUploadPage.tsx` (`/prescription`) — Consent panel, file dropzone, editable OCR lines, demo sample loader, candidate review list, delete/retention controls.
4. `HistoryPrivacyPage.tsx` (`/privacy`) — Browser search history list + Privacy & Data Handling Policy cards.
5. `LoginPage.tsx` (`/login`) — Email/password login form + one-click seeded demo account buttons.
6. `PharmacyDashboardPage.tsx` (`/pharmacy`) — Reliability panel, business hours form, incoming live-check request queue, 60-medicine inventory table.
7. `AdminDashboardPage.tsx` (`/admin`) — Pilot KPI cards, Pharmacy verification queue table, stale stock monitor, feedback reports, medicine master catalog table.

### Components (`client/src/components/`)
- `Header.tsx`, `SafetyBanner.tsx`, `MedicineSearchBar.tsx`, `PharmacyCard.tsx`, `PharmacyMap.tsx`, `LiveStockModal.tsx`, `StatusBadge.tsx`, `DemoDataBadge.tsx`, `Tooltip.tsx`, `Skeletons.tsx`.

---

## 2. Visual & Consistency Findings

1. **No Unified Design System or Shared UI Primitives:**
   - Buttons, cards, inputs, selects, modals, empty states, and page headers use ad hoc inline Tailwind classes across all 7 pages.
   - Radiuses mix `rounded-md`, `rounded-lg`, `rounded-xl`, and `rounded-full` inconsistently for similar buttons and tags.
   - `Button` disabled/loading/focus-visible states are repeated manually with slight variations across pages.

2. **Mobile (`375px`) Layout & Table Cramping:**
   - In `AdminDashboardPage` (`docs/before/admin-375.png`), the Pharmacy Verification Queue and Medicine Master tables render as multi-column `<table>` elements that squeeze pharmacy names across 3–4 narrow lines and push action buttons (`Approve` / `Reject`) into horizontal scroll containers. They need responsive card layouts on mobile (`< md`).
   - In `PharmacyDashboardPage` (`docs/before/pharmacy-375.png`), the Inventory table also squeezes columns on mobile, and the `Demo data` badge wraps awkwardly onto two lines (`Demo\ndata`) next to the page heading.
   - In `ResultsPage` (`docs/before/results-375.png`), long pharmacy names wrap tightly against the `24/7` and `Open now` pills, and long medicine chips wrap onto multiple tall lines.

3. **Desktop Pharmacy Dashboard Hierarchy:**
   - `PharmacyDashboardPage` stacks all panels in a single column on desktop instead of using a **sidebar layout** (sticky left navigation/profile/reliability/hours sidebar + main operations workspace for Live Queue & Inventory).

4. **Multi-Medicine Match & Status Clarity:**
   - Multi-medicine results show `"Partial match (2 of 3)"` text only, without a visual progress bar (`2 of 3 available`).
   - `Limited` stock currently appears as plain text appended inside the green `Confirmed` pill instead of a dedicated **amber text on light amber background** badge (`Limited`).

5. **Admin KPIs & Explanations:**
   - `AdminDashboardPage` KPI cards show numbers and labels without `InfoTooltip` metric definitions.

6. **Live-Check Modal & Notifications:**
   - `LiveStockModal` uses a basic left border rather than structured timeline step nodes (`Sent`, `Delivered`, `Responded`, `Timed out`).
   - User actions (`Save Hours`, `Report issue`, `Approve/Reject`, `Clear history`) lack a consistent `Toast` notification pattern.

7. **Glassmorphism / Sticky Offset:**
   - `ResultsPage` uses `bg-white/95 backdrop-blur` and hardcoded `top-[88px]`, which should be replaced with clean solid surfaces, a `Layout` wrapper, and consistent spacing (`8px` scale).
