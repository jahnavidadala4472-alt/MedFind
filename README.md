# MedFind — Emergency Medicine Availability Finder (MVP)

MedFind helps users quickly find nearby pharmacies that can confirm whether a requested medicine is in stock. **MedFind shows medicine availability only — it is not a medical advice, diagnosis, dosage, or substitution system.**

---

## Tech Stack
- **Frontend:** React 18, TypeScript, Tailwind CSS v4, Vite, Leaflet + OpenStreetMap (no paid map API key required)
- **Backend:** Node.js + Express + TypeScript (chosen over FastAPI for unified TypeScript tooling and zero-friction local execution on Node 24)
- **Database:** SQLite via Node 24 built-in `node:sqlite` (`DatabaseSync`) for instant local demo startup — see [Swapping to PostgreSQL](#swapping-to-postgresql) below
- **Auth:** HMAC-SHA256 JWT + scrypt password hashing with role-based access (`user`, `pharmacy`, `admin`)

---

## Quick Start (One Command)

### Prerequisites
- Node.js **v22.13+ / v24+** (tested on Node v24.19.0) and npm

### 1. Install dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Seed the demo database (optional — server also auto-seeds on first start)
```bash
npm run seed
```

### 3. Start API + Frontend with one command
```bash
npm run dev
```
- **Web App:** `http://127.0.0.1:5173`
- **API Server:** `http://127.0.0.1:3001`

### 4. Run automated tests
```bash
npm test
```

---

## Demo Account Credentials

All seeded accounts can also be filled in with one click on the **Sign in** (`/login`) page.

| Role | Email | Password | Assigned Pharmacy |
| :--- | :--- | :--- | :--- |
| **User** | `user@medfind.demo` | `UserDemo@123` | — |
| **Pharmacy** | `pharmacy@medfind.demo` | `PharmDemo@123` | Nims Gate 24/7 Pharmacy (Demo) |
| **Pharmacy** | `banjara@medfind.demo` | `PharmDemo@123` | Banjara Care Chemists (Demo) |
| **Pharmacy** | `jubilee@medfind.demo` | `PharmDemo@123` | Jubilee MedPlus Point (Demo) |
| **Admin** | `admin@medfind.demo` | `AdminDemo@123` | — |

---

## 3-Minute Demo Script

1. **Multilingual & Typo-Resilient Search (45s)**
   - Open `http://127.0.0.1:5173`. Notice the **Demo data** banner in the header and the persistent safety disclaimer in the footer.
   - Click the **`తెలుగు`** language toggle in the header to verify full UI translation, then switch back or keep testing in Telugu.
   - Type `paracetmol` (misspelled) or `పారాసెటమాల్` (Telugu) in the search box. Confirm the matched **Paracetamol 650 mg** option by clicking **Add**.

2. **Multi-Medicine Match & Results Split View (45s)**
   - Click **Try 3-medicine emergency check (Paracetamol + Azithromycin + ORS)** on the home page (or add Azithromycin 500 mg and WHO ORS manually).
   - Observe the split list + OpenStreetMap Leaflet view:
     - **Nims Gate 24/7 Pharmacy (Demo)** ranks #1 as a **Full match (3 of 3)** with green **Confirmed (Confirmed at ...)** badges and a `24/7` badge.
     - **Banjara Care Chemists (Demo)** shows **Partial match (2 of 3)** with **Missing / unconfirmed: Oral Rehydration Salts (WHO ORS)** explicitly listed.
     - Older confirmations (>2 hours) automatically display as **Unverified · Previous confirmation expired (>2h)**.
     - Hover/focus the **Response rate** info icon to inspect the 30-day definition tooltip.

3. **Live Stock-Check Request & Pharmacy Response Loop (60s)**
   - Open a second browser window (or incognito tab) at `http://127.0.0.1:5173/login` and sign in with `pharmacy@medfind.demo`.
   - Back in the User tab on `/results`, click **Check live stock** on **Nims Gate 24/7 Pharmacy (Demo)**. Watch the timeline advance from **Sent** → **Delivered to pharmacy dashboard**.
   - In the Pharmacy Portal tab, see the new ping in **Incoming Live Stock-Check Queue**, add an optional counter note, and click **Available** (or **Limited** / **Out of stock** / **Unable to respond**).
   - Return to the User tab: the modal immediately shows **Responded** via SSE and updates the pharmacy card's timestamped confirmation.

4. **Safe Prescription Upload & Admin KPIs (30s)**
   - Visit `/prescription`, check the explicit consent checkbox, click **Load demo prescription sample**, review the `Prescription required: pharmacist review` badges, and test **Delete uploaded image now**.
   - Sign in as `admin@medfind.demo` on `/admin` to view Pilot KPIs, the Pharmacy Verification Queue (`Charminar` & `LB Nagar` pending), Stale Stock Monitor (>2h), and Feedback Reports.

---

## What Is Demo Data
Every seeded record carries a visible **`Demo data`** badge in the page header, on every pharmacy card, and on every map pin popup:
- **60 Medicines:** Common emergency and OTC catalog with generic names, Indian brands, salts, Telugu names, transliterations, aliases, and schedule classes (`OTC`, `Schedule H`, `Schedule H1`).
- **15 Pharmacies (Hyderabad):** Fictional demo stores placed at real Hyderabad neighborhood coordinates (`Panjagutta`, `Banjara Hills`, `Jubilee Hills`, `Madhapur`, `Secunderabad`, etc.) with `is_24x7` flags and clearly marked placeholder numbers (`+91-040-0000-01xx (Demo)`).
- **Simulated Inventory & Reliability:** Deterministic seed inventory including recent confirmations, intentionally stale confirmations (>2h old to demonstrate automatic expiry), `Likely` baselines, `Out of stock` rows, and 30-day response rates.

---

## Swapping to PostgreSQL
The database layer is isolated in `server/src/db/`:
1. Replace `DatabaseSync` in `server/src/db/client.ts` with `pg.Pool` (`process.env.DATABASE_URL`).
2. Update `server/src/db/schema.ts` and parameterized `?` placeholders in `server/src/db/queries.ts`, `seed.ts`, and `routes/*.ts` to `$1, $2, ...` (or wrap `db.prepare` with a thin PostgreSQL adapter).
3. Run the schema initialization and `seedDatabase` against your PostgreSQL instance.
