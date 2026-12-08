import { DatabaseSync } from 'node:sqlite';

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'pharmacy', 'admin')),
      pharmacy_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS medicines (
      id TEXT PRIMARY KEY,
      generic_name TEXT NOT NULL,
      brand_names_json TEXT NOT NULL,
      salt_name TEXT NOT NULL,
      telugu_name TEXT NOT NULL,
      telugu_transliteration TEXT NOT NULL,
      aliases_json TEXT NOT NULL,
      form_strength TEXT NOT NULL,
      category TEXT NOT NULL,
      schedule_class TEXT NOT NULL CHECK (schedule_class IN ('OTC', 'Schedule H', 'Schedule H1', 'Schedule X')),
      prescription_required INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS pharmacies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      area TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      phone_placeholder TEXT NOT NULL,
      open_time TEXT NOT NULL,
      close_time TEXT NOT NULL,
      is_24x7 INTEGER NOT NULL DEFAULT 0,
      temporarily_closed INTEGER NOT NULL DEFAULT 0,
      verified_status TEXT NOT NULL DEFAULT 'verified' CHECK (verified_status IN ('verified', 'pending', 'rejected')),
      response_rate INTEGER NOT NULL DEFAULT 85,
      avg_response_minutes REAL NOT NULL DEFAULT 4.5,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS pharmacy_inventory (
      id TEXT PRIMARY KEY,
      pharmacy_id TEXT NOT NULL,
      medicine_id TEXT NOT NULL,
      raw_status TEXT NOT NULL CHECK (raw_status IN ('confirmed', 'limited', 'likely', 'unverified', 'out_of_stock')),
      source TEXT NOT NULL,
      confirmed_at TEXT,
      updated_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1,
      UNIQUE (pharmacy_id, medicine_id),
      FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS stock_check_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      session_token TEXT NOT NULL,
      pharmacy_id TEXT NOT NULL,
      medicine_ids_json TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('sent', 'delivered', 'responded', 'timed_out')),
      pharmacy_response TEXT CHECK (pharmacy_response IN ('available', 'limited', 'out_of_stock', 'unable_to_respond')),
      response_note TEXT,
      created_at TEXT NOT NULL,
      delivered_at TEXT,
      responded_at TEXT,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS prescription_uploads (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      consent_given INTEGER NOT NULL,
      filename TEXT NOT NULL,
      file_path TEXT,
      extracted_text TEXT,
      extracted_candidates_json TEXT NOT NULL,
      confirmed_medicine_ids_json TEXT,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS search_events (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      query_text TEXT NOT NULL,
      medicine_ids_json TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      radius_km REAL NOT NULL,
      result_count INTEGER NOT NULL,
      confirmed_match_count INTEGER NOT NULL,
      full_match_count INTEGER NOT NULL,
      latency_ms INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback_reports (
      id TEXT PRIMARY KEY,
      pharmacy_id TEXT,
      medicine_id TEXT,
      report_type TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
      created_at TEXT NOT NULL
    );
  `);
}
