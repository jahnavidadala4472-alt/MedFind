import fs from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import type {
  InventoryRecord,
  MedicineRecord,
  PharmacyRecord,
  RawInventoryStatus,
  ScheduleClass,
} from '../types.js';

export function getAllMedicines(db: DatabaseSync): MedicineRecord[] {
  const rows = db
    .prepare('SELECT * FROM medicines ORDER BY generic_name ASC')
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    generic_name: String(r.generic_name),
    brand_names: JSON.parse(String(r.brand_names_json)) as string[],
    salt_name: String(r.salt_name),
    telugu_name: String(r.telugu_name),
    telugu_transliteration: String(r.telugu_transliteration),
    aliases: JSON.parse(String(r.aliases_json)) as string[],
    form_strength: String(r.form_strength),
    category: String(r.category),
    schedule_class: String(r.schedule_class) as ScheduleClass,
    prescription_required: Number(r.prescription_required) === 1,
  }));
}

export function getMedicinesByIds(db: DatabaseSync, ids: string[]): MedicineRecord[] {
  if (ids.length === 0) return [];
  const all = getAllMedicines(db);
  const byId = new Map(all.map((m) => [m.id, m]));
  return ids.map((id) => byId.get(id)).filter((m): m is MedicineRecord => Boolean(m));
}

export function getAllPharmacies(db: DatabaseSync): PharmacyRecord[] {
  const rows = db.prepare('SELECT * FROM pharmacies ORDER BY name ASC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map(mapPharmacyRow);
}

export function getPharmacyById(db: DatabaseSync, id: string): PharmacyRecord | null {
  const row = db.prepare('SELECT * FROM pharmacies WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapPharmacyRow(row) : null;
}

function mapPharmacyRow(r: Record<string, unknown>): PharmacyRecord {
  return {
    id: String(r.id),
    name: String(r.name),
    area: String(r.area),
    address: String(r.address),
    city: String(r.city),
    lat: Number(r.lat),
    lng: Number(r.lng),
    phone_placeholder: String(r.phone_placeholder),
    open_time: String(r.open_time),
    close_time: String(r.close_time),
    is_24x7: Number(r.is_24x7) === 1,
    temporarily_closed: Number(r.temporarily_closed) === 1,
    verified_status: String(r.verified_status) as 'verified' | 'pending' | 'rejected',
    response_rate: Number(r.response_rate),
    avg_response_minutes: Number(r.avg_response_minutes),
    is_demo: Number(r.is_demo) === 1,
  };
}

export function getInventoryMap(
  db: DatabaseSync,
  medicineIds?: string[]
): Map<string, InventoryRecord> {
  let rows: Array<Record<string, unknown>>;
  if (medicineIds && medicineIds.length > 0) {
    const placeholders = medicineIds.map(() => '?').join(', ');
    rows = db
      .prepare(`SELECT * FROM pharmacy_inventory WHERE medicine_id IN (${placeholders})`)
      .all(...medicineIds) as Array<Record<string, unknown>>;
  } else {
    rows = db.prepare('SELECT * FROM pharmacy_inventory').all() as Array<Record<string, unknown>>;
  }

  const map = new Map<string, InventoryRecord>();
  for (const r of rows) {
    const rec: InventoryRecord = {
      id: String(r.id),
      pharmacy_id: String(r.pharmacy_id),
      medicine_id: String(r.medicine_id),
      raw_status: String(r.raw_status) as RawInventoryStatus,
      source: String(r.source),
      confirmed_at: r.confirmed_at ? String(r.confirmed_at) : null,
      updated_at: String(r.updated_at),
      is_demo: Number(r.is_demo) === 1,
    };
    map.set(`${rec.pharmacy_id}::${rec.medicine_id}`, rec);
  }
  return map;
}

export function expireTimedOutStockChecks(db: DatabaseSync, now = new Date()): number {
  const nowIso = now.toISOString();
  const result = db
    .prepare(
      `UPDATE stock_check_requests
       SET status = 'timed_out'
       WHERE status IN ('sent', 'delivered') AND expires_at <= ?`
    )
    .run(nowIso);
  return Number(result.changes ?? 0);
}

export function purgeExpiredPrescriptions(db: DatabaseSync, now = new Date()): number {
  const nowIso = now.toISOString();
  const rows = db
    .prepare(
      `SELECT id, file_path FROM prescription_uploads
       WHERE deleted_at IS NULL AND expires_at <= ?`
    )
    .all(nowIso) as Array<{ id: string; file_path: string | null }>;

  for (const row of rows) {
    if (row.file_path && fs.existsSync(row.file_path)) {
      try {
        fs.unlinkSync(row.file_path);
      } catch {
        // ignore file cleanup failure
      }
    }
    db.prepare(
      `UPDATE prescription_uploads
       SET deleted_at = ?, file_path = NULL, extracted_text = NULL
       WHERE id = ?`
    ).run(nowIso, row.id);
  }
  return rows.length;
}
