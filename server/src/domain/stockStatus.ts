import { CONFIG } from '../config.js';
import type { InventoryRecord, ResolvedStockStatus } from '../types.js';

const AUDITABLE_CONFIRMED_SOURCES = new Set([
  'live_check_response',
  'pharmacy_dashboard',
  'demo_confirmed_seed',
]);

const AUDITABLE_OUT_OF_STOCK_SOURCES = new Set([
  'live_check_response',
  'pharmacy_dashboard',
  'demo_confirmed_seed',
]);

/**
 * Resolves an inventory row into one of the four allowed UI states:
 *   confirmed | likely | unverified | out_of_stock
 *
 * Rules:
 * - Green ('confirmed') is ONLY returned when there is an auditable pharmacy source
 *   AND a valid `confirmed_at` timestamp within `ttlMinutes`.
 * - Confirmations older than `ttlMinutes` automatically fall back to 'unverified'
 *   without any manual database mutation.
 */
export function resolveEffectiveStockStatus(
  record: Pick<InventoryRecord, 'raw_status' | 'source' | 'confirmed_at'> | undefined | null,
  now: Date = new Date(),
  ttlMinutes: number = CONFIG.CONFIRMATION_TTL_MINUTES
): ResolvedStockStatus {
  if (!record) {
    return {
      status: 'unverified',
      is_limited: false,
      confirmed_at: null,
      source: 'none',
      expired: false,
      expired_from: null,
      last_confirmed_at: null,
    };
  }

  if (record.raw_status === 'out_of_stock') {
    if (AUDITABLE_OUT_OF_STOCK_SOURCES.has(record.source)) {
      return {
        status: 'out_of_stock',
        is_limited: false,
        confirmed_at: record.confirmed_at,
        source: record.source,
        expired: false,
        expired_from: null,
        last_confirmed_at: record.confirmed_at,
      };
    }
    return {
      status: 'unverified',
      is_limited: false,
      confirmed_at: null,
      source: record.source,
      expired: false,
      expired_from: null,
      last_confirmed_at: null,
    };
  }

  if (record.raw_status === 'confirmed' || record.raw_status === 'limited') {
    if (!record.confirmed_at || !AUDITABLE_CONFIRMED_SOURCES.has(record.source)) {
      return {
        status: 'unverified',
        is_limited: false,
        confirmed_at: null,
        source: record.source,
        expired: false,
        expired_from: null,
        last_confirmed_at: null,
      };
    }

    const confirmedMs = Date.parse(record.confirmed_at);
    if (Number.isNaN(confirmedMs)) {
      return {
        status: 'unverified',
        is_limited: false,
        confirmed_at: null,
        source: record.source,
        expired: false,
        expired_from: null,
        last_confirmed_at: null,
      };
    }

    const ageMs = now.getTime() - confirmedMs;
    const ttlMs = ttlMinutes * 60_000;

    if (ageMs > ttlMs) {
      return {
        status: 'unverified',
        is_limited: false,
        confirmed_at: null,
        source: record.source,
        expired: true,
        expired_from: record.raw_status,
        last_confirmed_at: record.confirmed_at,
      };
    }

    return {
      status: 'confirmed',
      is_limited: record.raw_status === 'limited',
      confirmed_at: record.confirmed_at,
      source: record.source,
      expired: false,
      expired_from: null,
      last_confirmed_at: record.confirmed_at,
    };
  }

  if (record.raw_status === 'likely') {
    return {
      status: 'likely',
      is_limited: false,
      confirmed_at: null,
      source: record.source,
      expired: false,
      expired_from: null,
      last_confirmed_at: null,
    };
  }

  return {
    status: 'unverified',
    is_limited: false,
    confirmed_at: null,
    source: record.source,
    expired: false,
    expired_from: null,
    last_confirmed_at: record.confirmed_at,
  };
}
