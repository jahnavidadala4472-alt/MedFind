import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveEffectiveStockStatus } from '../domain/stockStatus.js';

test('returns confirmed only with auditable source and timestamp within 2h TTL', () => {
  const now = new Date('2026-12-07T12:00:00.000Z');
  const recent = new Date(now.getTime() - 45 * 60_000).toISOString();

  const res = resolveEffectiveStockStatus(
    {
      raw_status: 'confirmed',
      source: 'live_check_response',
      confirmed_at: recent,
    },
    now,
    120
  );

  assert.equal(res.status, 'confirmed');
  assert.equal(res.expired, false);
  assert.equal(res.confirmed_at, recent);
});

test('automatically expires confirmations older than 2 hours to unverified without manual DB change', () => {
  const now = new Date('2026-12-07T12:00:00.000Z');
  const stale = new Date(now.getTime() - 121 * 60_000).toISOString();

  const res = resolveEffectiveStockStatus(
    {
      raw_status: 'confirmed',
      source: 'pharmacy_dashboard',
      confirmed_at: stale,
    },
    now,
    120
  );

  assert.equal(res.status, 'unverified');
  assert.equal(res.expired, true);
  assert.equal(res.expired_from, 'confirmed');
  assert.equal(res.last_confirmed_at, stale);
  assert.equal(res.confirmed_at, null);
});

test('never returns confirmed if source is non-auditable or timestamp is missing', () => {
  const now = new Date('2026-12-07T12:00:00.000Z');

  const noSource = resolveEffectiveStockStatus(
    {
      raw_status: 'confirmed',
      source: 'demo_baseline',
      confirmed_at: now.toISOString(),
    },
    now,
    120
  );
  assert.equal(noSource.status, 'unverified');

  const noTimestamp = resolveEffectiveStockStatus(
    {
      raw_status: 'confirmed',
      source: 'pharmacy_dashboard',
      confirmed_at: null,
    },
    now,
    120
  );
  assert.equal(noTimestamp.status, 'unverified');
});

test('handles likely, out_of_stock, and missing inventory rows properly', () => {
  const now = new Date('2026-12-07T12:00:00.000Z');

  assert.equal(
    resolveEffectiveStockStatus(
      { raw_status: 'likely', source: 'demo_baseline', confirmed_at: null },
      now
    ).status,
    'likely'
  );

  assert.equal(
    resolveEffectiveStockStatus(
      {
        raw_status: 'out_of_stock',
        source: 'pharmacy_dashboard',
        confirmed_at: now.toISOString(),
      },
      now
    ).status,
    'out_of_stock'
  );

  assert.equal(resolveEffectiveStockStatus(undefined, now).status, 'unverified');
});
