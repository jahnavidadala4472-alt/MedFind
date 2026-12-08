import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG } from './config.js';
import { getDb } from './db/client.js';
import { expireTimedOutStockChecks, purgeExpiredPrescriptions } from './db/queries.js';
import { seedDatabase } from './db/seed.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { eventsRouter } from './routes/events.js';
import { medicinesRouter } from './routes/medicines.js';
import { pharmaciesRouter } from './routes/pharmacies.js';
import { pharmacyPortalRouter } from './routes/pharmacyPortal.js';
import { prescriptionsRouter } from './routes/prescriptions.js';
import { stockChecksRouter } from './routes/stockChecks.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'medfind-api', is_demo: true });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/medicines', medicinesRouter);
  app.use('/api/pharmacies', pharmaciesRouter);
  app.use('/api/stock-checks', stockChecksRouter);
  app.use('/api/prescriptions', prescriptionsRouter);
  app.use('/api/pharmacy', pharmacyPortalRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/events', eventsRouter);

  // Serve built client bundle in single-server / production deployments when present
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  const indexHtmlPath = path.join(clientDistDir, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    app.use(express.static(clientDistDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/') && !req.path.includes('.')) {
        return res.sendFile(indexHtmlPath);
      }
      return next();
    });
  }

  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('[MedFind API Error]', err.message);
      res.status(400).json({ error: err.message || 'Unexpected server error' });
    }
  );

  return app;
}

const db = getDb();
seedDatabase(db);

// Periodic cleanup for short-lived prescription retention and timed-out live checks
setInterval(() => {
  try {
    expireTimedOutStockChecks(db);
    purgeExpiredPrescriptions(db);
  } catch {
    // ignore
  }
}, 15_000).unref();

const app = createApp();
const host = process.env.HOST || '0.0.0.0';
app.listen(CONFIG.PORT, host, () => {
  console.log(`MedFind API listening on http://${host}:${CONFIG.PORT}`);
});
