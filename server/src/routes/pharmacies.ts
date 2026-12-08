import crypto from 'node:crypto';
import { Router } from 'express';
import { CONFIG } from '../config.js';
import { getDb } from '../db/client.js';
import { getAllPharmacies, getInventoryMap, getMedicinesByIds } from '../db/queries.js';
import { rankPharmaciesForSearch } from '../domain/ranking.js';
import { optionalAuth, type AuthenticatedRequest } from '../middleware/auth.js';

export const pharmaciesRouter = Router();

pharmaciesRouter.post('/search', optionalAuth, (req: AuthenticatedRequest, res) => {
  const startedAt = Date.now();
  const body = req.body as {
    medicine_ids?: string[];
    lat?: number;
    lng?: number;
    radius_km?: number;
    open_only?: boolean;
    only_24x7?: boolean;
    query_text?: string;
  };

  const medicineIds = Array.isArray(body.medicine_ids)
    ? Array.from(new Set(body.medicine_ids.map(String).filter(Boolean)))
    : [];

  if (medicineIds.length === 0) {
    res.status(400).json({ error: 'Select at least one medicine to search' });
    return;
  }

  const db = getDb();
  const requestedMedicines = getMedicinesByIds(db, medicineIds);
  if (requestedMedicines.length === 0) {
    res.status(404).json({ error: 'No matching medicines found in catalog' });
    return;
  }

  const userLat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : CONFIG.DEFAULT_CENTER.lat;
  const userLng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : CONFIG.DEFAULT_CENTER.lng;
  const radiusKm = typeof body.radius_km === 'number' && body.radius_km > 0 ? body.radius_km : 8;

  const pharmacies = getAllPharmacies(db);
  const inventoryByKey = getInventoryMap(
    db,
    requestedMedicines.map((m) => m.id)
  );

  const ranked = rankPharmaciesForSearch({
    pharmacies,
    medicines: requestedMedicines,
    inventoryByKey,
    userLat,
    userLng,
    radiusKm,
    openOnly: Boolean(body.open_only),
    only24x7: Boolean(body.only_24x7),
  });

  const latencyMs = Math.max(1, Date.now() - startedAt);
  const confirmedMatchCount = ranked.results.filter((r) => r.confirmed_count > 0).length;
  const fullMatchCount = ranked.results.filter((r) => r.match_tier === 'full').length;

  db.prepare(
    `INSERT INTO search_events (
      id, user_id, query_text, medicine_ids_json, lat, lng, radius_km,
      result_count, confirmed_match_count, full_match_count, latency_ms, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `se-${crypto.randomUUID().slice(0, 8)}`,
    req.auth?.sub ?? null,
    body.query_text ?? requestedMedicines.map((m) => m.generic_name).join(', '),
    JSON.stringify(requestedMedicines.map((m) => m.id)),
    userLat,
    userLng,
    ranked.effective_radius_km,
    ranked.results.length,
    confirmedMatchCount,
    fullMatchCount,
    latencyMs,
    new Date().toISOString()
  );

  res.json({
    is_demo: true,
    confirmation_ttl_minutes: CONFIG.CONFIRMATION_TTL_MINUTES,
    center: { lat: userLat, lng: userLng },
    requested_medicines: requestedMedicines,
    effective_radius_km: ranked.effective_radius_km,
    fallback_applied: ranked.fallback_applied,
    fallback_reason: ranked.fallback_reason,
    results: ranked.results,
  });
});

pharmaciesRouter.post('/feedback', (req, res) => {
  const { pharmacy_id, medicine_id, report_type, message } = req.body as {
    pharmacy_id?: string;
    medicine_id?: string;
    report_type?: string;
    message?: string;
  };

  if (!message || !message.trim()) {
    res.status(400).json({ error: 'Feedback message is required' });
    return;
  }

  const db = getDb();
  const id = `fb-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(
    `INSERT INTO feedback_reports (id, pharmacy_id, medicine_id, report_type, message, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?)`
  ).run(
    id,
    pharmacy_id ?? null,
    medicine_id ?? null,
    report_type ?? 'stock_mismatch',
    message.trim(),
    new Date().toISOString()
  );

  res.status(201).json({ id, status: 'open' });
});
