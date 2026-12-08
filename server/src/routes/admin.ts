import { Router } from 'express';
import { getDb } from '../db/client.js';
import {
  expireTimedOutStockChecks,
  getAllMedicines,
  getAllPharmacies,
  getInventoryMap,
} from '../db/queries.js';
import { resolveEffectiveStockStatus } from '../domain/stockStatus.js';
import { requireAuth } from '../middleware/auth.js';

export const adminRouter = Router();

adminRouter.use(requireAuth(['admin']));

adminRouter.get('/overview', (_req, res) => {
  const db = getDb();
  expireTimedOutStockChecks(db);

  const pharmacies = getAllPharmacies(db);
  const medicines = getAllMedicines(db);
  const invMap = getInventoryMap(db);
  const now = new Date();

  const medById = new Map(medicines.map((m) => [m.id, m]));
  const pharmById = new Map(pharmacies.map((p) => [p.id, p]));

  const staleListings: Array<{
    inventory_id: string;
    pharmacy_id: string;
    pharmacy_name: string;
    medicine_id: string;
    medicine_name: string;
    last_confirmed_at: string;
    hours_old: number;
  }> = [];

  let totalConfirmedRaw = 0;
  let totalExpired = 0;

  for (const inv of invMap.values()) {
    if (inv.raw_status === 'confirmed' || inv.raw_status === 'limited') {
      totalConfirmedRaw++;
      const resolved = resolveEffectiveStockStatus(inv, now);
      if (resolved.expired && resolved.last_confirmed_at) {
        totalExpired++;
        const hoursOld =
          Math.round(
            ((now.getTime() - Date.parse(resolved.last_confirmed_at)) / 3_600_000) * 10
          ) / 10;
        staleListings.push({
          inventory_id: inv.id,
          pharmacy_id: inv.pharmacy_id,
          pharmacy_name: pharmById.get(inv.pharmacy_id)?.name ?? inv.pharmacy_id,
          medicine_id: inv.medicine_id,
          medicine_name: medById.get(inv.medicine_id)?.generic_name ?? inv.medicine_id,
          last_confirmed_at: resolved.last_confirmed_at,
          hours_old: hoursOld,
        });
      }
    }
  }

  staleListings.sort((a, b) => b.hours_old - a.hours_old);

  const searchEvents = db.prepare('SELECT * FROM search_events').all() as Array<
    Record<string, unknown>
  >;
  const avgSearchMs =
    searchEvents.length > 0
      ? Math.round(
          searchEvents.reduce((acc, s) => acc + Number(s.latency_ms), 0) / searchEvents.length
        )
      : 0;
  const searchesWithConfirmed = searchEvents.filter(
    (s) => Number(s.confirmed_match_count) > 0
  ).length;
  const multiMedSearches = searchEvents.filter((s) => {
    const ids = JSON.parse(String(s.medicine_ids_json)) as string[];
    return ids.length >= 2;
  });
  const multiMedFullMatches = multiMedSearches.filter(
    (s) => Number(s.full_match_count) > 0
  ).length;

  const checkRows = db.prepare('SELECT * FROM stock_check_requests').all() as Array<
    Record<string, unknown>
  >;
  const respondedChecks = checkRows.filter(
    (c) => String(c.status) === 'responded' && c.responded_at && c.created_at
  );
  const avgCheckRespMin =
    respondedChecks.length > 0
      ? Math.round(
          (respondedChecks.reduce((acc, c) => {
            const diffMin =
              (Date.parse(String(c.responded_at)) - Date.parse(String(c.created_at))) / 60_000;
            return acc + Math.max(0.1, diffMin);
          }, 0) /
            respondedChecks.length) *
            10
        ) / 10
      : 0;

  const verifiedPharmacies = pharmacies.filter((p) => p.verified_status === 'verified');
  const avgPharmacyResponseRate =
    verifiedPharmacies.length > 0
      ? Math.round(
          verifiedPharmacies.reduce((acc, p) => acc + p.response_rate, 0) /
            verifiedPharmacies.length
        )
      : 0;

  const feedbackRows = db
    .prepare('SELECT * FROM feedback_reports ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const feedbackReports = feedbackRows.map((f) => ({
    id: String(f.id),
    pharmacy_id: f.pharmacy_id ? String(f.pharmacy_id) : null,
    pharmacy_name: f.pharmacy_id ? pharmById.get(String(f.pharmacy_id))?.name ?? null : null,
    medicine_id: f.medicine_id ? String(f.medicine_id) : null,
    medicine_name: f.medicine_id ? medById.get(String(f.medicine_id))?.generic_name ?? null : null,
    report_type: String(f.report_type),
    message: String(f.message),
    status: String(f.status),
    created_at: String(f.created_at),
  }));

  res.json({
    is_demo: true,
    kpis: {
      avg_search_to_result_ms: avgSearchMs,
      avg_live_check_response_minutes: avgCheckRespMin,
      pct_searches_with_confirmed:
        searchEvents.length > 0
          ? Math.round((searchesWithConfirmed / searchEvents.length) * 100)
          : 0,
      pharmacy_response_rate_pct: avgPharmacyResponseRate,
      stale_stock_rate_pct:
        totalConfirmedRaw > 0 ? Math.round((totalExpired / totalConfirmedRaw) * 100) : 0,
      multi_medicine_full_match_rate_pct:
        multiMedSearches.length > 0
          ? Math.round((multiMedFullMatches / multiMedSearches.length) * 100)
          : 0,
      total_searches: searchEvents.length,
      total_live_checks: checkRows.length,
    },
    pharmacies,
    stale_listings: staleListings.slice(0, 40),
    total_stale_count: staleListings.length,
    feedback_reports: feedbackReports,
    medicines,
  });
});

adminRouter.patch('/pharmacies/:id/verify', (req, res) => {
  const { verified_status } = req.body as { verified_status?: 'verified' | 'rejected' | 'pending' };
  if (!verified_status || !['verified', 'rejected', 'pending'].includes(verified_status)) {
    res.status(400).json({ error: 'Invalid verified_status' });
    return;
  }

  const db = getDb();
  const result = db
    .prepare('UPDATE pharmacies SET verified_status = ? WHERE id = ?')
    .run(verified_status, req.params.id);

  if (Number(result.changes ?? 0) === 0) {
    res.status(404).json({ error: 'Pharmacy not found' });
    return;
  }

  res.json({ id: req.params.id, verified_status });
});

adminRouter.post('/inventory/:id/mark-unverified', (req, res) => {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const result = db
    .prepare(
      `UPDATE pharmacy_inventory
       SET raw_status = 'unverified', source = 'admin_override', confirmed_at = NULL, updated_at = ?
       WHERE id = ?`
    )
    .run(nowIso, req.params.id);

  if (Number(result.changes ?? 0) === 0) {
    res.status(404).json({ error: 'Inventory row not found' });
    return;
  }

  res.json({ id: req.params.id, raw_status: 'unverified' });
});

adminRouter.patch('/feedback/:id', (req, res) => {
  const { status } = req.body as { status?: 'open' | 'resolved' };
  if (!status || !['open', 'resolved'].includes(status)) {
    res.status(400).json({ error: 'Invalid feedback status' });
    return;
  }

  const db = getDb();
  const result = db
    .prepare('UPDATE feedback_reports SET status = ? WHERE id = ?')
    .run(status, req.params.id);

  if (Number(result.changes ?? 0) === 0) {
    res.status(404).json({ error: 'Feedback report not found' });
    return;
  }

  res.json({ id: req.params.id, status });
});
