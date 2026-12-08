import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const CONFIG = {
  PORT: Number(process.env.PORT || 3001),
  JWT_SECRET: process.env.JWT_SECRET || 'medfind-demo-local-secret-key-2026',
  DB_PATH: process.env.MEDFIND_DB_PATH || path.resolve(__dirname, '../data/medfind.sqlite'),
  UPLOADS_DIR: process.env.MEDFIND_UPLOADS_DIR || path.resolve(__dirname, '../data/uploads'),
  CONFIRMATION_TTL_MINUTES: Number(process.env.CONFIRMATION_TTL_MINUTES || 120),
  STOCK_CHECK_TIMEOUT_MS: Number(process.env.STOCK_CHECK_TIMEOUT_MS || 60_000),
  PRESCRIPTION_RETENTION_MINUTES: Number(process.env.PRESCRIPTION_RETENTION_MINUTES || 15),
  DEFAULT_CITY: 'Hyderabad',
  DEFAULT_CENTER: {
    lat: 17.4239,
    lng: 78.4483,
    label: 'Panjagutta / Banjara Hills, Hyderabad',
  },
} as const;
