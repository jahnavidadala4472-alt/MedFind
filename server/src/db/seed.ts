import { fileURLToPath } from 'node:url';
import { getDb } from './client.js';
import { SEED_MEDICINES, SEED_PHARMACIES } from './seedData.js';
import { hashPassword } from '../middleware/auth.js';
import type { DatabaseSync } from 'node:sqlite';

export const DEMO_ACCOUNTS = [
  {
    id: 'user-demo-1',
    email: 'user@medfind.demo',
    password: 'UserDemo@123',
    name: 'Aarav Rao (Demo User)',
    role: 'user' as const,
    pharmacy_id: null,
  },
  {
    id: 'user-pharm-1',
    email: 'pharmacy@medfind.demo',
    password: 'PharmDemo@123',
    name: 'Nims Gate Pharmacist',
    role: 'pharmacy' as const,
    pharmacy_id: 'pharm-01',
  },
  {
    id: 'user-pharm-2',
    email: 'banjara@medfind.demo',
    password: 'PharmDemo@123',
    name: 'Banjara Care Pharmacist',
    role: 'pharmacy' as const,
    pharmacy_id: 'pharm-02',
  },
  {
    id: 'user-pharm-3',
    email: 'jubilee@medfind.demo',
    password: 'PharmDemo@123',
    name: 'Jubilee MedPlus Pharmacist',
    role: 'pharmacy' as const,
    pharmacy_id: 'pharm-03',
  },
  {
    id: 'user-admin-1',
    email: 'admin@medfind.demo',
    password: 'AdminDemo@123',
    name: 'MedFind Operations Admin',
    role: 'admin' as const,
    pharmacy_id: null,
  },
];

export function seedDatabase(db: DatabaseSync, options: { reset?: boolean } = {}): void {
  const existingCount = (db.prepare('SELECT COUNT(*) as c FROM medicines').get() as { c: number }).c;
  if (existingCount > 0 && !options.reset) {
    return;
  }

  const now = new Date();
  const minsAgo = (mins: number) => new Date(now.getTime() - mins * 60_000).toISOString();

  db.exec('BEGIN');
  try {
    if (options.reset) {
      db.exec(`
        DELETE FROM feedback_reports;
        DELETE FROM search_events;
        DELETE FROM prescription_uploads;
        DELETE FROM stock_check_requests;
        DELETE FROM pharmacy_inventory;
        DELETE FROM users;
        DELETE FROM pharmacies;
        DELETE FROM medicines;
      `);
    }

    const insertUser = db.prepare(`
      INSERT INTO users (id, email, password_hash, name, role, pharmacy_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const acc of DEMO_ACCOUNTS) {
      insertUser.run(
        acc.id,
        acc.email,
        hashPassword(acc.password),
        acc.name,
        acc.role,
        acc.pharmacy_id,
        now.toISOString()
      );
    }

    const insertMed = db.prepare(`
      INSERT INTO medicines (
        id, generic_name, brand_names_json, salt_name, telugu_name,
        telugu_transliteration, aliases_json, form_strength, category,
        schedule_class, prescription_required
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const med of SEED_MEDICINES) {
      insertMed.run(
        med.id,
        med.generic_name,
        JSON.stringify(med.brand_names),
        med.salt_name,
        med.telugu_name,
        med.telugu_transliteration,
        JSON.stringify(med.aliases),
        med.form_strength,
        med.category,
        med.schedule_class,
        med.prescription_required ? 1 : 0
      );
    }

    const insertPharm = db.prepare(`
      INSERT INTO pharmacies (
        id, name, area, address, city, lat, lng, phone_placeholder,
        open_time, close_time, is_24x7, temporarily_closed, verified_status,
        response_rate, avg_response_minutes, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ph of SEED_PHARMACIES) {
      insertPharm.run(
        ph.id,
        ph.name,
        ph.area,
        ph.address,
        ph.city,
        ph.lat,
        ph.lng,
        ph.phone_placeholder,
        ph.open_time,
        ph.close_time,
        ph.is_24x7 ? 1 : 0,
        ph.temporarily_closed ? 1 : 0,
        ph.verified_status,
        ph.response_rate,
        ph.avg_response_minutes,
        ph.is_demo ? 1 : 0
      );
    }

    // Seed realistic inventory distribution across the 15 pharmacies & 60 medicines
    // Ensuring multi-medicine demos (e.g. Paracetamol + Azithromycin + ORS) show Full Match, Partial Match, Likely, Expired->Unverified, and Out of Stock!
    const insertInv = db.prepare(`
      INSERT INTO pharmacy_inventory (
        id, pharmacy_id, medicine_id, raw_status, source, confirmed_at, updated_at, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const coreMeds = [
      'med-paracetamol-650',
      'med-azithromycin-500',
      'med-ors-who',
      'med-amox-clav-625',
      'med-salbutamol-inhaler',
      'med-pantoprazole-40',
      'med-cetirizine-10',
      'med-ondansetron-4',
      'med-metformin-500',
      'med-insulin-glargine',
      'med-nitroglycerin',
      'med-epinephrine-inj',
    ];

    let invIdx = 1;
    for (let pIdx = 0; pIdx < SEED_PHARMACIES.length; pIdx++) {
      const ph = SEED_PHARMACIES[pIdx];
      for (let mIdx = 0; mIdx < SEED_MEDICINES.length; mIdx++) {
        const med = SEED_MEDICINES[mIdx];
        let rawStatus: 'confirmed' | 'limited' | 'likely' | 'unverified' | 'out_of_stock' = 'unverified';
        let source = 'system_unverified';
        let confirmedAt: string | null = null;
        let updatedAt = minsAgo(30);

        // Craft clear deterministic patterns for key demo scenarios
        if (ph.id === 'pharm-01') {
          // Nims Gate 24/7: Full match for Paracetamol + Azithromycin + ORS + Epinephrine + Insulin
          if (
            med.id === 'med-paracetamol-650' ||
            med.id === 'med-azithromycin-500' ||
            med.id === 'med-ors-who' ||
            med.id === 'med-salbutamol-inhaler' ||
            med.id === 'med-epinephrine-inj' ||
            med.id === 'med-insulin-glargine'
          ) {
            rawStatus = 'confirmed';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(18 + (mIdx % 15));
            updatedAt = confirmedAt;
          } else if (med.id === 'med-nitroglycerin') {
            rawStatus = 'limited';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(25);
            updatedAt = confirmedAt;
          } else if (mIdx % 3 === 0) {
            rawStatus = 'likely';
            source = 'demo_baseline';
          }
        } else if (ph.id === 'pharm-02') {
          // Banjara Care: Partial match (2 of 3 for Paracetamol + Azithromycin + ORS: ORS is out_of_stock)
          if (med.id === 'med-paracetamol-650' || med.id === 'med-azithromycin-500') {
            rawStatus = 'confirmed';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(32);
            updatedAt = confirmedAt;
          } else if (med.id === 'med-ors-who') {
            rawStatus = 'out_of_stock';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(15);
            updatedAt = confirmedAt;
          } else if (med.id === 'med-pantoprazole-40') {
            // Seeded expired confirmation (> 2 hours old -> automatically evaluates to Unverified!)
            rawStatus = 'confirmed';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(195);
            updatedAt = confirmedAt;
          } else if (mIdx % 2 === 0) {
            rawStatus = 'likely';
            source = 'demo_baseline';
          }
        } else if (ph.id === 'pharm-03') {
          // Jubilee MedPlus 24/7: Full match on common emergency set, expired on Cetirizine
          if (
            med.id === 'med-paracetamol-650' ||
            med.id === 'med-azithromycin-500' ||
            med.id === 'med-ors-who' ||
            med.id === 'med-amox-clav-625'
          ) {
            rawStatus = 'confirmed';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(42);
            updatedAt = confirmedAt;
          } else if (med.id === 'med-cetirizine-10') {
            // Expired confirmation (3.5h ago)
            rawStatus = 'confirmed';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(210);
            updatedAt = confirmedAt;
          } else if (mIdx % 2 === 1) {
            rawStatus = 'likely';
            source = 'demo_baseline';
          }
        } else if (ph.id === 'pharm-04') {
          // Somajiguda Lifeline: Paracetamol confirmed, Azithromycin likely, ORS unverified (expired)
          if (med.id === 'med-paracetamol-650') {
            rawStatus = 'confirmed';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(55);
            updatedAt = confirmedAt;
          } else if (med.id === 'med-azithromycin-500') {
            rawStatus = 'likely';
            source = 'demo_baseline';
          } else if (med.id === 'med-ors-who') {
            rawStatus = 'confirmed';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(240); // Expired!
            updatedAt = confirmedAt;
          } else if (mIdx % 4 === 0) {
            rawStatus = 'likely';
            source = 'demo_baseline';
          }
        } else if (ph.id === 'pharm-07' || ph.id === 'pharm-08') {
          // 24/7 outer hubs (Madhapur, Secunderabad): strong confirmed stock
          if (coreMeds.includes(med.id)) {
            rawStatus = mIdx % 5 === 4 ? 'likely' : 'confirmed';
            source = rawStatus === 'confirmed' ? 'demo_confirmed_seed' : 'demo_baseline';
            confirmedAt = rawStatus === 'confirmed' ? minsAgo(35 + pIdx * 3) : null;
            updatedAt = confirmedAt ?? minsAgo(60);
          }
        } else {
          // Remaining pharmacies: realistic mix of likely, expired confirmations, out_of_stock, unverified
          const selector = (pIdx + mIdx) % 7;
          if (selector === 0) {
            rawStatus = 'confirmed';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(48 + (mIdx % 40));
            updatedAt = confirmedAt;
          } else if (selector === 1) {
            // Stale confirmation (> 2 hours -> auto-expires to Unverified)
            rawStatus = 'confirmed';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(155 + (mIdx % 90));
            updatedAt = confirmedAt;
          } else if (selector === 2 || selector === 3) {
            rawStatus = 'likely';
            source = 'demo_baseline';
          } else if (selector === 4) {
            rawStatus = 'out_of_stock';
            source = 'demo_confirmed_seed';
            confirmedAt = minsAgo(25);
            updatedAt = confirmedAt;
          }
        }

        insertInv.run(
          `inv-${String(invIdx++).padStart(4, '0')}`,
          ph.id,
          med.id,
          rawStatus,
          source,
          confirmedAt,
          updatedAt
        );
      }
    }

    // Seed initial search events for Pilot KPI dashboard
    const insertSearch = db.prepare(`
      INSERT INTO search_events (
        id, user_id, query_text, medicine_ids_json, lat, lng, radius_km,
        result_count, confirmed_match_count, full_match_count, latency_ms, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleSearches = [
      ['se-01', 'paracetamol', ['med-paracetamol-650'], 10, 6, 6, 42, minsAgo(180)],
      ['se-02', 'పారాసెటమాల్, azithromycin, ors', ['med-paracetamol-650', 'med-azithromycin-500', 'med-ors-who'], 10, 5, 3, 58, minsAgo(120)],
      ['se-03', 'asthalin inhaler', ['med-salbutamol-inhaler'], 8, 4, 4, 39, minsAgo(90)],
      ['se-04', 'lantus insulin', ['med-insulin-glargine'], 7, 2, 2, 47, minsAgo(45)],
      ['se-05', 'dolo 650, pan d', ['med-paracetamol-650', 'med-pan-d'], 9, 4, 2, 51, minsAgo(20)],
    ] as const;
    for (const [id, q, meds, resCount, confCount, fullCount, latMs, ts] of sampleSearches) {
      insertSearch.run(
        id,
        'user-demo-1',
        q,
        JSON.stringify(meds),
        17.4239,
        78.4483,
        10,
        resCount,
        confCount,
        fullCount,
        latMs,
        ts
      );
    }

    // Seed one historical live stock-check request (responded) & one active pending request for pharm-01
    const insertCheck = db.prepare(`
      INSERT INTO stock_check_requests (
        id, user_id, session_token, pharmacy_id, medicine_ids_json,
        status, pharmacy_response, response_note, created_at, delivered_at, responded_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertCheck.run(
      'chk-demo-1',
      'user-demo-1',
      'demo-session',
      'pharm-01',
      JSON.stringify(['med-insulin-glargine']),
      'responded',
      'available',
      '2 pens available in cold-chain fridge (Demo)',
      minsAgo(22),
      minsAgo(22),
      minsAgo(19),
      minsAgo(18)
    );
    insertCheck.run(
      'chk-demo-2',
      'user-demo-1',
      'demo-session',
      'pharm-02',
      JSON.stringify(['med-epinephrine-inj']),
      'responded',
      'unable_to_respond',
      'Counter busy during shift handover (Demo)',
      minsAgo(40),
      minsAgo(40),
      minsAgo(35),
      minsAgo(34)
    );

    // Seed feedback reports for Admin dashboard
    const insertFeedback = db.prepare(`
      INSERT INTO feedback_reports (
        id, pharmacy_id, medicine_id, report_type, message, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertFeedback.run(
      'fb-01',
      'pharm-04',
      'med-ors-who',
      'stale_listing',
      'Listing showed old confirmation timestamp; pharmacist confirmed restock arrives evening. (Demo report)',
      'open',
      minsAgo(65)
    );
    insertFeedback.run(
      'fb-02',
      'pharm-02',
      'med-ors-who',
      'out_of_stock_accuracy',
      'Confirmed out-of-stock status matched counter availability. (Demo feedback)',
      'resolved',
      minsAgo(140)
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

const isCli =
  process.argv[1] &&
  fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();

if (isCli) {
  const db = getDb();
  const reset = process.argv.includes('--reset');
  seedDatabase(db, { reset: reset || true });
  console.log(
    `Seeded MedFind SQLite database with ${SEED_MEDICINES.length} medicines, ${SEED_PHARMACIES.length} pharmacies, and ${DEMO_ACCOUNTS.length} demo accounts.`
  );
}
