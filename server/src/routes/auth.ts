import { Router } from 'express';
import { getDb } from '../db/client.js';
import { DEMO_ACCOUNTS } from '../db/seed.js';
import {
  requireAuth,
  signToken,
  verifyPassword,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import type { UserRole } from '../types.js';

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT id, email, password_hash, name, role, pharmacy_id FROM users WHERE email = ?')
    .get(email.trim().toLowerCase()) as
    | {
        id: string;
        email: string;
        password_hash: string;
        name: string;
        role: UserRole;
        pharmacy_id: string | null;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const token = signToken({
    sub: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    pharmacy_id: row.pharmacy_id,
  });

  res.json({
    token,
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      pharmacy_id: row.pharmacy_id,
    },
  });
});

authRouter.post('/logout', (_req, res) => {
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth(), (req: AuthenticatedRequest, res) => {
  res.json({ user: req.auth });
});

authRouter.get('/demo-accounts', (_req, res) => {
  res.json({
    is_demo: true,
    accounts: DEMO_ACCOUNTS.map((a) => ({
      email: a.email,
      password: a.password,
      name: a.name,
      role: a.role,
      pharmacy_id: a.pharmacy_id,
    })),
  });
});
