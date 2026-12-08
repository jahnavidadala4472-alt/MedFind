import crypto from 'node:crypto';
import { Router } from 'express';
import { CONFIG } from '../config.js';
import { getDb } from '../db/client.js';
import {
  expireTimedOutStockChecks,
  getMedicinesByIds,
  getPharmacyById,
} from '../db/queries.js';
import { optionalAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { broadcastEvent } from '../realtime/sse.js';

export const stockChecksRouter = Router();

function formatStockCheckRow(row: Record<string, unknown>) {
  const db = getDb();
  const medIds = JSON.parse(String(row.medicine_ids_json)) as string[];
  const medicines = getMedicinesByIds(db, medIds);
  const pharmacy = getPharmacyById(db, String(row.pharmacy_id));

  const expiresMs = Date.parse(String(row.expires_at));
  const remainingSeconds = Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));

  return {
    id: String(row.id),
    pharmacy_id: String(row.pharmacy_id),
    pharmacy_name: pharmacy?.name ?? 'Demo Pharmacy',
    pharmacy_phone: pharmacy?.phone_placeholder ?? '',
    medicine_ids: medIds,
    medicines: medicines.map((m) => ({
      id: m.id,
      generic_name: m.generic_name,
      form_strength: m.form_strength,
      prescription_required: m.prescription_required,
    })),
    status: String(row.status),
    pharmacy_response: row.pharmacy_response ? String(row.pharmacy_response) : null,
    response_note: row.response_note ? String(row.response_note) : null,
    created_at: String(row.created_at),
    delivered_at: row.delivered_at ? String(row.delivered_at) : null,
    responded_at: row.responded_at ? String(row.responded_at) : null,
    expires_at: String(row.expires_at),
    remaining_seconds: remainingSeconds,
  };
}

stockChecksRouter.post('/', optionalAuth, (req: AuthenticatedRequest, res) => {
  const { pharmacy_id, medicine_ids, session_token } = req.body as {
    pharmacy_id?: string;
    medicine_ids?: string[];
    session_token?: string;
  };

  if (!pharmacy_id || !Array.isArray(medicine_ids) || medicine_ids.length === 0) {
    res.status(400).json({ error: 'pharmacy_id and at least one medicine_id are required' });
    return;
  }

  const db = getDb();
  const pharmacy = getPharmacyById(db, pharmacy_id);
  if (!pharmacy) {
    res.status(404).json({ error: 'Pharmacy not found' });
    return;
  }

  const uniqueMedIds = Array.from(new Set(medicine_ids.map(String)));
  const meds = getMedicinesByIds(db, uniqueMedIds);
  if (meds.length === 0) {
    res.status(404).json({ error: 'Requested medicines not found' });
    return;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + CONFIG.STOCK_CHECK_TIMEOUT_MS);
  const id = `chk-${crypto.randomUUID().slice(0, 8)}`;

  db.prepare(
    `INSERT INTO stock_check_requests (
      id, user_id, session_token, pharmacy_id, medicine_ids_json,
      status, pharmacy_response, response_note, created_at, delivered_at, responded_at, expires_at
    ) VALUES (?, ?, ?, ?, ?, 'sent', NULL, NULL, ?, NULL, NULL, ?)`
  ).run(
    id,
    req.auth?.sub ?? null,
    session_token ?? 'anon-session',
    pharmacy.id,
    JSON.stringify(meds.map((m) => m.id)),
    now.toISOString(),
    expiresAt.toISOString()
  );

  const createdRow = db
    .prepare('SELECT * FROM stock_check_requests WHERE id = ?')
    .get(id) as Record<string, unknown>;
  const formatted = formatStockCheckRow(createdRow);

  broadcastEvent('stock_check_created', formatted);

  // Transition sent -> delivered quickly to reflect delivery to pharmacy dashboard queue
  setTimeout(() => {
    try {
      const deliveredAt = new Date().toISOString();
      const updated = db
        .prepare(
          `UPDATE stock_check_requests
           SET status = 'delivered', delivered_at = ?
           WHERE id = ? AND status = 'sent'`
        )
        .run(deliveredAt, id);

      if (Number(updated.changes ?? 0) > 0) {
        const row = db
          .prepare('SELECT * FROM stock_check_requests WHERE id = ?')
          .get(id) as Record<string, unknown> | undefined;
        if (row) {
          broadcastEvent('stock_check_updated', formatStockCheckRow(row));
        }
      }
    } catch {
      // ignore if DB closed during shutdown
    }
  }, 450);

  res.status(201).json(formatted);
});

stockChecksRouter.get('/:id', (req, res) => {
  const db = getDb();
  expireTimedOutStockChecks(db);

  const row = db
    .prepare('SELECT * FROM stock_check_requests WHERE id = ?')
    .get(req.params.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Stock-check request not found' });
    return;
  }

  res.json(formatStockCheckRow(row));
});
