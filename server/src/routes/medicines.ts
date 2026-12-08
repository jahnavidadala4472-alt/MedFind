import { Router } from 'express';
import { getDb } from '../db/client.js';
import { getAllMedicines } from '../db/queries.js';
import { matchMedicines } from '../domain/normalize.js';
import { detectMedicalAdviceIntent } from '../domain/safety.js';

export const medicinesRouter = Router();

medicinesRouter.get('/match', (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (!q) {
    res.json({ query: q, advice_guard: { isAdviceQuery: false }, matches: [] });
    return;
  }

  const adviceGuard = detectMedicalAdviceIntent(q);
  if (adviceGuard.isAdviceQuery) {
    res.json({
      query: q,
      advice_guard: adviceGuard,
      matches: [],
    });
    return;
  }

  const db = getDb();
  const catalog = getAllMedicines(db);
  const matches = matchMedicines(q, catalog, 8);

  res.json({
    query: q,
    advice_guard: adviceGuard,
    matches,
  });
});

medicinesRouter.get('/', (req, res) => {
  const db = getDb();
  let catalog = getAllMedicines(db);

  const q = String(req.query.q ?? '').trim();
  const schedule = String(req.query.schedule ?? '').trim();
  const category = String(req.query.category ?? '').trim();

  if (q) {
    catalog = matchMedicines(q, catalog, 60).map((m) => m.medicine);
  }
  if (schedule && schedule !== 'ALL') {
    catalog = catalog.filter((m) => m.schedule_class === schedule);
  }
  if (category && category !== 'ALL') {
    catalog = catalog.filter((m) => m.category === category);
  }

  res.json({
    is_demo: true,
    count: catalog.length,
    medicines: catalog,
  });
});
