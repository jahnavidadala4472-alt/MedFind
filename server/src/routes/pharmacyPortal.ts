import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb } from '../db/client.js';
import {
  expireTimedOutStockChecks,
  getAllMedicines,
  getInventoryMap,
  getMedicinesByIds,
  getPharmacyById,
} from '../db/queries.js';
import { resolveEffectiveStockStatus } from '../domain/stockStatus.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { broadcastEvent } from '../realtime/sse.js';
import type { PharmacyCheckResponse, RawInventoryStatus } from '../types.js';

export const pharmacyPortalRouter = Router();

pharmacyPortalRouter.use(requireAuth(['pharmacy', 'admin']));

function resolveTargetPharmacyId(req: AuthenticatedRequest): string | null {
  if (req.auth?.role === 'admin' && req.query.pharmacy_id) {
    return String(req.query.pharmacy_id);
  }
  return req.auth?.pharmacy_id ?? null;
}

pharmacyPortalRouter.get('/dashboard', (req: AuthenticatedRequest, res) => {
  const pharmacyId = resolveTargetPharmacyId(req);
  if (!pharmacyId) {
    res.status(400).json({ error: 'No pharmacy associated with this account' });
    return;
  }

  const db = getDb();
  expireTimedOutStockChecks(db);

  const pharmacy = getPharmacyById(db, pharmacyId);
  if (!pharmacy) {
    res.status(404).json({ error: 'Pharmacy not found' });
    return;
  }

  const medicines = getAllMedicines(db);
  const invMap = getInventoryMap(db);
  const now = new Date();

  const inventory = medicines.map((med) => {
    const rec = invMap.get(`${pharmacyId}::${med.id}`);
    const resolved = resolveEffectiveStockStatus(rec, now);
    return {
      medicine: med,
      raw_status: rec?.raw_status ?? 'unverified',
      source: rec?.source ?? 'none',
      confirmed_at: rec?.confirmed_at ?? null,
      updated_at: rec?.updated_at ?? null,
      effective: resolved,
    };
  });

  const checkRows = db
    .prepare(
      `SELECT * FROM stock_check_requests
       WHERE pharmacy_id = ?
       ORDER BY created_at DESC
       LIMIT 30`
    )
    .all(pharmacyId) as Array<Record<string, unknown>>;

  const incomingRequests = checkRows.map((row) => {
    const medIds = JSON.parse(String(row.medicine_ids_json)) as string[];
    const meds = getMedicinesByIds(db, medIds);
    const expiresMs = Date.parse(String(row.expires_at));
    return {
      id: String(row.id),
      status: String(row.status),
      pharmacy_response: row.pharmacy_response ? String(row.pharmacy_response) : null,
      response_note: row.response_note ? String(row.response_note) : null,
      created_at: String(row.created_at),
      delivered_at: row.delivered_at ? String(row.delivered_at) : null,
      responded_at: row.responded_at ? String(row.responded_at) : null,
      expires_at: String(row.expires_at),
      remaining_seconds: Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000)),
      medicines: meds.map((m) => ({
        id: m.id,
        generic_name: m.generic_name,
        form_strength: m.form_strength,
        prescription_required: m.prescription_required,
      })),
    };
  });

  const respondedCount = incomingRequests.filter((r) => r.status === 'responded').length;
  const timedOutCount = incomingRequests.filter((r) => r.status === 'timed_out').length;

  res.json({
    is_demo: true,
    pharmacy,
    inventory,
    incoming_requests: incomingRequests,
    analytics: {
      response_rate: pharmacy.response_rate,
      avg_response_minutes: pharmacy.avg_response_minutes,
      responded_count: respondedCount,
      timed_out_count: timedOutCount,
      confirmed_items_count: inventory.filter((i) => i.effective.status === 'confirmed').length,
      stale_items_count: inventory.filter((i) => i.effective.expired).length,
      reliability_definition:
        'Response rate: % of live-check requests answered within 10 minutes over the last 30 days.',
    },
  });
});

pharmacyPortalRouter.patch('/inventory/:medicineId', (req: AuthenticatedRequest, res) => {
  const pharmacyId = resolveTargetPharmacyId(req);
  if (!pharmacyId) {
    res.status(400).json({ error: 'No pharmacy associated with this account' });
    return;
  }

  const { status } = req.body as { status?: 'available' | 'limited' | 'out_of_stock' };
  const mapStatus: Record<string, RawInventoryStatus> = {
    available: 'confirmed',
    limited: 'limited',
    out_of_stock: 'out_of_stock',
  };

  const rawStatus = status ? mapStatus[status] : undefined;
  if (!rawStatus) {
    res.status(400).json({ error: 'status must be available, limited, or out_of_stock' });
    return;
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const medicineId = String(req.params.medicineId);

  const existing = db
    .prepare('SELECT id FROM pharmacy_inventory WHERE pharmacy_id = ? AND medicine_id = ?')
    .get(pharmacyId, medicineId) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE pharmacy_inventory
       SET raw_status = ?, source = 'pharmacy_dashboard', confirmed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(rawStatus, nowIso, nowIso, existing.id);
  } else {
    db.prepare(
      `INSERT INTO pharmacy_inventory (
        id, pharmacy_id, medicine_id, raw_status, source, confirmed_at, updated_at, is_demo
      ) VALUES (?, ?, ?, ?, 'pharmacy_dashboard', ?, ?, 1)`
    ).run(`inv-${crypto.randomUUID().slice(0, 8)}`, pharmacyId, medicineId, rawStatus, nowIso, nowIso);
  }

  const resolved = resolveEffectiveStockStatus(
    { raw_status: rawStatus, source: 'pharmacy_dashboard', confirmed_at: nowIso },
    new Date()
  );

  broadcastEvent('inventory_updated', {
    pharmacy_id: pharmacyId,
    medicine_id: medicineId,
    effective: resolved,
  });

  res.json({
    pharmacy_id: pharmacyId,
    medicine_id: medicineId,
    raw_status: rawStatus,
    effective: resolved,
  });
});

pharmacyPortalRouter.patch('/hours', (req: AuthenticatedRequest, res) => {
  const pharmacyId = resolveTargetPharmacyId(req);
  if (!pharmacyId) {
    res.status(400).json({ error: 'No pharmacy associated with this account' });
    return;
  }

  const { open_time, close_time, is_24x7, temporarily_closed } = req.body as {
    open_time?: string;
    close_time?: string;
    is_24x7?: boolean;
    temporarily_closed?: boolean;
  };

  const db = getDb();
  const current = getPharmacyById(db, pharmacyId);
  if (!current) {
    res.status(404).json({ error: 'Pharmacy not found' });
    return;
  }

  db.prepare(
    `UPDATE pharmacies
     SET open_time = ?, close_time = ?, is_24x7 = ?, temporarily_closed = ?
     WHERE id = ?`
  ).run(
    open_time ?? current.open_time,
    close_time ?? current.close_time,
    typeof is_24x7 === 'boolean' ? (is_24x7 ? 1 : 0) : current.is_24x7 ? 1 : 0,
    typeof temporarily_closed === 'boolean'
      ? temporarily_closed
        ? 1
        : 0
      : current.temporarily_closed
      ? 1
      : 0,
    pharmacyId
  );

  const updated = getPharmacyById(db, pharmacyId);
  broadcastEvent('pharmacy_hours_updated', updated);
  res.json({ pharmacy: updated });
});

pharmacyPortalRouter.post('/stock-checks/:id/respond', (req: AuthenticatedRequest, res) => {
  const pharmacyId = resolveTargetPharmacyId(req);
  if (!pharmacyId) {
    res.status(400).json({ error: 'No pharmacy associated with this account' });
    return;
  }

  const { response, note } = req.body as {
    response?: PharmacyCheckResponse;
    note?: string;
  };

  const validResponses: PharmacyCheckResponse[] = [
    'available',
    'limited',
    'out_of_stock',
    'unable_to_respond',
  ];
  if (!response || !validResponses.includes(response)) {
    res.status(400).json({
      error: 'response must be available, limited, out_of_stock, or unable_to_respond',
    });
    return;
  }

  const db = getDb();
  const checkId = String(req.params.id);
  const row = db
    .prepare('SELECT * FROM stock_check_requests WHERE id = ? AND pharmacy_id = ?')
    .get(checkId, pharmacyId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Stock-check request not found for this pharmacy' });
    return;
  }

  const now = new Date();
  const nowIso = now.toISOString();

  db.prepare(
    `UPDATE stock_check_requests
     SET status = 'responded',
         pharmacy_response = ?,
         response_note = ?,
         delivered_at = COALESCE(delivered_at, ?),
         responded_at = ?
     WHERE id = ?`
  ).run(response, note?.trim() || null, nowIso, nowIso, checkId);

  const medIds = JSON.parse(String(row.medicine_ids_json)) as string[];

  // Never show a stock confirmation unless pharmacy explicitly confirmed Available/Limited/Out of stock
  if (response !== 'unable_to_respond') {
    const rawStatus: RawInventoryStatus =
      response === 'available'
        ? 'confirmed'
        : response === 'limited'
        ? 'limited'
        : 'out_of_stock';

    for (const medId of medIds) {
      const existing = db
        .prepare('SELECT id FROM pharmacy_inventory WHERE pharmacy_id = ? AND medicine_id = ?')
        .get(pharmacyId, medId) as { id: string } | undefined;

      if (existing) {
        db.prepare(
          `UPDATE pharmacy_inventory
           SET raw_status = ?, source = 'live_check_response', confirmed_at = ?, updated_at = ?
           WHERE id = ?`
        ).run(rawStatus, nowIso, nowIso, existing.id);
      } else {
        db.prepare(
          `INSERT INTO pharmacy_inventory (
            id, pharmacy_id, medicine_id, raw_status, source, confirmed_at, updated_at, is_demo
          ) VALUES (?, ?, ?, ?, 'live_check_response', ?, ?, 1)`
        ).run(
          `inv-${crypto.randomUUID().slice(0, 8)}`,
          pharmacyId,
          medId,
          rawStatus,
          nowIso,
          nowIso
        );
      }
    }
  }

  const updatedRow = db
    .prepare('SELECT * FROM stock_check_requests WHERE id = ?')
    .get(checkId) as Record<string, unknown>;
  const meds = getMedicinesByIds(db, medIds);
  const pharmacy = getPharmacyById(db, pharmacyId);

  const payload = {
    id: String(updatedRow.id),
    pharmacy_id: pharmacyId,
    pharmacy_name: pharmacy?.name ?? 'Demo Pharmacy',
    pharmacy_phone: pharmacy?.phone_placeholder ?? '',
    medicine_ids: medIds,
    medicines: meds.map((m) => ({
      id: m.id,
      generic_name: m.generic_name,
      form_strength: m.form_strength,
      prescription_required: m.prescription_required,
    })),
    status: String(updatedRow.status),
    pharmacy_response: String(updatedRow.pharmacy_response),
    response_note: updatedRow.response_note ? String(updatedRow.response_note) : null,
    created_at: String(updatedRow.created_at),
    delivered_at: updatedRow.delivered_at ? String(updatedRow.delivered_at) : null,
    responded_at: String(updatedRow.responded_at),
    expires_at: String(updatedRow.expires_at),
    remaining_seconds: 0,
  };

  broadcastEvent('stock_check_updated', payload);
  broadcastEvent('inventory_updated', { pharmacy_id: pharmacyId, medicine_ids: medIds });

  res.json(payload);
});
