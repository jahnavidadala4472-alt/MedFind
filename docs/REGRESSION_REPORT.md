# MedFind Visual Refactor — Regression Report

**Date:** 2026-12-07

## 1. Automated Unit & Domain Test Suite (`npm.cmd test`)

| Run | Tests | Passed | Failed | Duration |
| :--- | :---: | :---: | :---: | :---: |
| **Baseline (Step 1)** | 10 | 10 | 0 | 360.79 ms |
| **Post-Refactor (Step 5)** | 10 | 10 | 0 | 782.65 ms |

All 10 tests across `normalize.test.ts`, `stockStatus.test.ts`, and `ranking.test.ts` passed identically with zero changes to server or test files.

**Build Verification:**
- `npm.cmd --prefix server run build` (`tsc`): **PASS** (0 errors)
- `npm.cmd --prefix client run build` (`tsc -b && vite build`): **PASS** (0 errors, 1625 modules transformed)

---

## 2. End-to-End Functional Checklist (Step 5)

Verified in headless Chrome + API against the live restyled build (`verify_checklist.mjs`):

| # | Check | Result | Observed Verification |
| :-: | :--- | :---: | :--- |
| 1 | Search `"paracetamol"` and Telugu `"పారాసెటమాల్"`; confirm matches appear & select | **PASS** | `enMatches: 4`, `teMatches: 4`, `selectedChips: true` |
| 2 | Results show distance, open/closed status, and stock labels | **PASS** | Distance (`km`), `Open now` / `Closed`, and `Confirmed` labels rendered |
| 3 | Stock status expiry moves Confirmed (>2h) to Unverified | **PASS** | Seeded 195m-old `med-pantoprazole-40` at `pharm-02` returned `status: "unverified"`, `expired: true` |
| 4 | Live-check request sends, pharmacy receives it, user sees live update | **PASS** | Request created, visible in `GET /api/pharmacy/dashboard`, responded `limited`, modal updated to `Responded: Limited` |
| 5 | Multi-medicine full and partial matches are correct | **PASS** | 3-med search showed `Full match (3 of 3)`, `Partial match (2 of 3)`, and `Missing / unconfirmed:` list |
| 6 | Prescription upload requires consent and allows delete | **PASS** | `consent_given: false` returned HTTP `400`; sample upload + `Delete uploaded image now` showed deletion confirmation |
| 7 | Pharmacy & Admin dashboards load and actions save | **PASS** | Pharmacy hours save showed `Business hours updated`; Admin verification approve showed `Pharmacy marked as verified` |
| 8 | Language toggle switches all UI labels | **PASS** | Toggling to `తెలుగు` updated header nav, demo badge, hero title, and body labels to Telugu |
| 9 | Call and Directions links work | **PASS** | 9 `tel:` links and 9 `openstreetmap.org/directions` links rendered on results |

---

## 3. Behavior & Contract Preservation
- **Places where existing behavior could not be preserved:** **None (0)** — all routes, props, event handlers, form field names, ARIA attributes, API endpoints, and business rules were preserved unchanged.
