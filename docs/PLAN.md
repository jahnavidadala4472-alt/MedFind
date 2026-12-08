# MedFind MVP — Architecture & Implementation Plan

## Backend Choice
**Node.js + Express + TypeScript** backed by **SQLite** (via Node 24's built-in `node:sqlite` `DatabaseSync`), with a repository/query module designed so swapping to PostgreSQL (`pg`) requires only replacing the DB adapter in `server/src/db/`. SQLite is used for zero-friction local demo setup (no external Postgres service required on this machine); PostgreSQL migration notes are included in `README.md`.

## 1. Folder Structure
```
medfind/
├── package.json                  # Root scripts: dev, build, seed, test
├── tsconfig.base.json
├── docs/
│   ├── PLAN.md
│   └── screenshots/              # Desktop (1440px) & mobile (375px) screenshots
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── data/                     # SQLite DB + ephemeral prescription uploads (auto-cleaned)
│   └── src/
│       ├── index.ts              # Express app, static/CORS, SSE events, error handler
│       ├── config.ts             # Constants (CONFIRMATION_TTL_MS = 2h, JWT secret, retention)
│       ├── db/
│       │   ├── schema.ts         # Table definitions & migrations
│       │   ├── client.ts         # SQLite connection wrapper
│       │   └── seed.ts           # 60 medicines, 15 Hyderabad pharmacies, inventory, accounts
│       ├── domain/
│       │   ├── normalize.ts      # Spelling/alias/Telugu transliteration & script normalization
│       │   ├── stockStatus.ts    # 4-state status resolution + automatic 2-hour expiry logic
│       │   ├── ranking.ts        # Multi-medicine matching, distance, reliability ranking & fallback
│       │   └── safety.ts         # Medical-advice / dosage / substitution guardrails
│       ├── middleware/
│       │   └── auth.ts           # JWT signing/verification + role-based guards (user, pharmacy, admin)
│       ├── routes/
│       │   ├── auth.ts
│       │   ├── medicines.ts
│       │   ├── pharmacies.ts
│       │   ├── stockChecks.ts
│       │   ├── prescriptions.ts
│       │   ├── pharmacyPortal.ts
│       │   ├── admin.ts
│       │   └── events.ts         # SSE stream for live stock-check updates
│       └── tests/
│           ├── normalize.test.ts
│           ├── stockStatus.test.ts
│           └── ranking.test.ts
└── client/
    ├── package.json
    ├── index.html                # Inter + Noto Sans Telugu fonts
    ├── vite.config.ts            # Proxy /api -> http://localhost:3001
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── i18n/
        │   ├── translations.ts   # Complete English & Telugu UI dictionary
        │   └── LanguageContext.tsx
        ├── auth/
        │   └── AuthContext.tsx
        ├── api/
        │   └── client.ts
        ├── types/
        │   └── index.ts
        ├── components/
        │   ├── Header.tsx
        │   ├── SafetyBanner.tsx
        │   ├── StatusBadge.tsx   # Confirmed / Likely / Unverified / Out of stock (icon + text)
        │   ├── DemoDataBadge.tsx
        │   ├── Tooltip.tsx
        │   ├── MedicineSearchBar.tsx
        │   ├── PharmacyMap.tsx   # OpenStreetMap + Leaflet interactive map
        │   ├── PharmacyCard.tsx
        │   ├── LiveStockModal.tsx
        │   └── Skeletons.tsx
        └── pages/
            ├── HomePage.tsx
            ├── ResultsPage.tsx         # Split list/map + Multi-medicine match view + Smart fallback
            ├── PrescriptionUploadPage.tsx
            ├── HistoryPrivacyPage.tsx
            ├── LoginPage.tsx
            ├── PharmacyDashboardPage.tsx
            └── AdminDashboardPage.tsx
```

## 2. Data Models (SQLite / PostgreSQL-compatible)
- `users`: `id`, `email`, `password_hash`, `name`, `role` (`user` | `pharmacy` | `admin`), `pharmacy_id` (nullable), `created_at`
- `medicines`: `id`, `generic_name`, `brand_names_json`, `salt_name`, `telugu_name`, `telugu_transliteration`, `aliases_json`, `form_strength`, `category`, `schedule_class`, `prescription_required`
- `pharmacies`: `id`, `name`, `area`, `address`, `city`, `lat`, `lng`, `phone_placeholder`, `open_time`, `close_time`, `is_24x7`, `temporarily_closed`, `verified_status` (`verified` | `pending` | `rejected`), `response_rate`, `avg_response_minutes`, `is_demo`
- `pharmacy_inventory`: `id`, `pharmacy_id`, `medicine_id`, `raw_status` (`confirmed` | `limited` | `likely` | `unverified` | `out_of_stock`), `source` (`pharmacy_dashboard` | `live_check_response` | `demo_baseline` | `demo_confirmed_seed`), `confirmed_at` (ISO timestamp, nullable), `updated_at`, `is_demo`
- `stock_check_requests`: `id`, `user_id` (nullable), `session_token`, `pharmacy_id`, `medicine_ids_json`, `status` (`sent` | `delivered` | `responded` | `timed_out`), `pharmacy_response` (`available` | `limited` | `out_of_stock` | `unable_to_respond` | null), `response_note`, `created_at`, `delivered_at`, `responded_at`, `expires_at`
- `prescription_uploads`: `id`, `user_id` (nullable), `consent_given`, `filename`, `extracted_candidates_json`, `confirmed_medicine_ids_json`, `created_at`, `expires_at`, `deleted_at`
- `search_events`: `id`, `query_text`, `medicine_ids_json`, `lat`, `lng`, `result_count`, `confirmed_match_count`, `full_match_count`, `latency_ms`, `created_at`
- `feedback_reports`: `id`, `pharmacy_id`, `medicine_id` (nullable), `report_type`, `message`, `status` (`open` | `resolved`), `created_at`

## 3. API Routes
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/medicines/match?q=...` — Normalizes Latin/Telugu/alias input, detects medical-advice queries, returns candidate matches
- `GET /api/medicines` — Catalog listing (filterable by schedule/category)
- `POST /api/pharmacies/search` — Multi-medicine search with lat/lng, radius_km, open_only, 24x7_only, smart fallback expansion, automatic 2h expiry evaluation, and ranking
- `POST /api/stock-checks` — Create live stock-check ping to pharmacy
- `GET /api/stock-checks/:id` — Get live stock-check status & timeline
- `GET /api/events` — SSE stream for real-time stock-check & inventory updates
- `POST /api/prescriptions/upload` — Requires `consent=true`, parses file, extracts candidate medicines, stores transiently (15m demo TTL)
- `POST /api/prescriptions/:id/confirm` — User confirms extracted medicine IDs
- `DELETE /api/prescriptions/:id` — Immediate deletion of uploaded prescription data
- `POST /api/feedback` — Submit inaccurate stock report / feedback
- Pharmacy (`role=pharmacy`):
  - `GET /api/pharmacy/dashboard` — Inventory, hours, incoming stock-check queue, reliability metrics
  - `PATCH /api/pharmacy/inventory/:medicineId` — One-tap status toggle (`available` | `limited` | `out_of_stock`)
  - `PATCH /api/pharmacy/hours` — Update open/close times, 24/7, or temp closed
  - `POST /api/pharmacy/stock-checks/:id/respond` — Respond with `available` | `limited` | `out_of_stock` | `unable_to_respond`
- Admin (`role=admin`):
  - `GET /api/admin/overview` — KPIs, verification queue, stale inventory, feedback reports, medicine catalog summary
  - `PATCH /api/admin/pharmacies/:id/verify` — Approve or reject pharmacy
  - `POST /api/admin/inventory/:id/mark-unverified` — Flag stale listing
  - `PATCH /api/admin/feedback/:id` — Resolve report

## 4. Page Map
- **User**:
  - `/` — Home with large multi-medicine search, quick chips (including Telugu), Safety footer
  - `/results` — Split view (List + Leaflet Map), Multi-medicine match filter & badges, Smart fallback banner, Live stock-check modal/drawer
  - `/prescription` — Consent-first Prescription Upload, candidate confirmation, pharmacist-review badges, delete/retention controls
  - `/privacy` — Search History (local + server clear) & Full Privacy Policy
- **Pharmacy**:
  - `/login` — Role-based login with demo credential quick-fill
  - `/pharmacy` — Pharmacy Dashboard (Incoming live-check queue, One-tap Inventory toggles, Hours & Profile, Response Analytics)
- **Admin**:
  - `/admin` — Admin Dashboard (Pilot KPIs, Pharmacy verification queue, Stock freshness monitor, Medicine master & schedule table, Feedback & reports)
