import { resolveEffectiveStockStatus } from './stockStatus.js';
import type {
  InventoryRecord,
  MedicineRecord,
  PharmacyRecord,
  ResolvedStockStatus,
} from '../types.js';

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function parseMinutesOfDay(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function isPharmacyOpenNow(pharmacy: PharmacyRecord, now: Date = new Date()): boolean {
  if (pharmacy.temporarily_closed) return false;
  if (pharmacy.is_24x7) return true;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const openMin = parseMinutesOfDay(pharmacy.open_time);
  const closeMin = parseMinutesOfDay(pharmacy.close_time);

  if (closeMin > openMin) {
    return currentMinutes >= openMin && currentMinutes < closeMin;
  }
  // Overnight window (e.g., 09:00 to 02:00)
  return currentMinutes >= openMin || currentMinutes < closeMin;
}

export type MatchTier = 'full' | 'partial' | 'likely_only' | 'unverified' | 'out_of_stock';

export interface MedicineStockItem {
  medicine_id: string;
  generic_name: string;
  form_strength: string;
  telugu_name: string;
  prescription_required: boolean;
  schedule_class: string;
  stock: ResolvedStockStatus;
}

export interface RankedPharmacyResult {
  pharmacy: PharmacyRecord;
  distance_km: number;
  is_open: boolean;
  medicine_stocks: MedicineStockItem[];
  confirmed_count: number;
  likely_count: number;
  unverified_count: number;
  out_of_stock_count: number;
  total_requested: number;
  match_tier: MatchTier;
  missing_medicines: Array<{ id: string; generic_name: string; status: string }>;
  why_this_pharmacy: string;
  is_fallback: boolean;
}

export interface SearchRankOptions {
  pharmacies: PharmacyRecord[];
  medicines: MedicineRecord[];
  inventoryByKey: Map<string, InventoryRecord>;
  userLat: number;
  userLng: number;
  radiusKm: number;
  openOnly?: boolean;
  only24x7?: boolean;
  now?: Date;
  ttlMinutes?: number;
}

export interface SearchRankOutput {
  results: RankedPharmacyResult[];
  effective_radius_km: number;
  fallback_applied: boolean;
  fallback_reason: string | null;
}

function evaluatePharmacies(
  pharmacies: PharmacyRecord[],
  options: SearchRankOptions,
  isFallback: boolean
): RankedPharmacyResult[] {
  const now = options.now ?? new Date();
  const ttlMinutes = options.ttlMinutes;

  return pharmacies.map((pharmacy) => {
    const distance_km = haversineKm(options.userLat, options.userLng, pharmacy.lat, pharmacy.lng);
    const is_open = isPharmacyOpenNow(pharmacy, now);

    const medicine_stocks: MedicineStockItem[] = options.medicines.map((med) => {
      const key = `${pharmacy.id}::${med.id}`;
      const inv = options.inventoryByKey.get(key);
      const stock = resolveEffectiveStockStatus(inv, now, ttlMinutes);
      return {
        medicine_id: med.id,
        generic_name: med.generic_name,
        form_strength: med.form_strength,
        telugu_name: med.telugu_name,
        prescription_required: med.prescription_required,
        schedule_class: med.schedule_class,
        stock,
      };
    });

    let confirmed_count = 0;
    let likely_count = 0;
    let unverified_count = 0;
    let out_of_stock_count = 0;
    const missing_medicines: Array<{ id: string; generic_name: string; status: string }> = [];

    for (const item of medicine_stocks) {
      if (item.stock.status === 'confirmed') {
        confirmed_count++;
      } else {
        missing_medicines.push({
          id: item.medicine_id,
          generic_name: item.generic_name,
          status: item.stock.status,
        });
        if (item.stock.status === 'likely') likely_count++;
        else if (item.stock.status === 'out_of_stock') out_of_stock_count++;
        else unverified_count++;
      }
    }

    const total_requested = options.medicines.length;
    let match_tier: MatchTier = 'unverified';
    if (total_requested > 0 && confirmed_count === total_requested) {
      match_tier = 'full';
    } else if (confirmed_count > 0) {
      match_tier = 'partial';
    } else if (likely_count > 0) {
      match_tier = 'likely_only';
    } else if (total_requested > 0 && out_of_stock_count === total_requested) {
      match_tier = 'out_of_stock';
    }

    const parts: string[] = [];
    if (confirmed_count > 0) {
      parts.push(
        total_requested > 1
          ? `${confirmed_count} of ${total_requested} confirmed`
          : 'Confirmed in stock'
      );
    } else if (likely_count > 0) {
      parts.push('Likely stocked (unconfirmed)');
    } else if (out_of_stock_count === total_requested && total_requested > 0) {
      parts.push('Reported out of stock');
    } else {
      parts.push('Stock unverified — live check or call recommended');
    }

    parts.push(`${distance_km} km away`);
    if (pharmacy.is_24x7) parts.push('Open 24/7');
    else if (is_open) parts.push('Open now');
    else parts.push('Currently closed');
    parts.push(`${pharmacy.response_rate}% response rate`);

    return {
      pharmacy,
      distance_km,
      is_open,
      medicine_stocks,
      confirmed_count,
      likely_count,
      unverified_count,
      out_of_stock_count,
      total_requested,
      match_tier,
      missing_medicines,
      why_this_pharmacy: parts.join(' • '),
      is_fallback: isFallback,
    };
  });
}

export function compareRankedPharmacies(a: RankedPharmacyResult, b: RankedPharmacyResult): number {
  // 1. Confirmed medicines count (highest first -> full matches beat partial)
  if (b.confirmed_count !== a.confirmed_count) {
    return b.confirmed_count - a.confirmed_count;
  }
  // 2. Likely count (when confirmed ties)
  if (b.likely_count !== a.likely_count) {
    return b.likely_count - a.likely_count;
  }
  // 3. Avoid all-out-of-stock pharmacies at the top
  const aAllOut = a.match_tier === 'out_of_stock' ? 1 : 0;
  const bAllOut = b.match_tier === 'out_of_stock' ? 1 : 0;
  if (aAllOut !== bAllOut) {
    return aAllOut - bAllOut;
  }
  // 4. Open status (open before closed)
  if (a.is_open !== b.is_open) {
    return a.is_open ? -1 : 1;
  }
  // 5. Distance (nearest first)
  if (a.distance_km !== b.distance_km) {
    return a.distance_km - b.distance_km;
  }
  // 6. Response reliability (highest first)
  return b.pharmacy.response_rate - a.pharmacy.response_rate;
}

export function rankPharmaciesForSearch(options: SearchRankOptions): SearchRankOutput {
  const now = options.now ?? new Date();
  const verifiedPharmacies = options.pharmacies.filter((p) => p.verified_status === 'verified');

  const filterByFlags = (p: PharmacyRecord, radius: number) => {
    const dist = haversineKm(options.userLat, options.userLng, p.lat, p.lng);
    if (dist > radius) return false;
    if (options.only24x7 && !p.is_24x7) return false;
    if (options.openOnly && !isPharmacyOpenNow(p, now)) return false;
    return true;
  };

  let matching = verifiedPharmacies.filter((p) => filterByFlags(p, options.radiusKm));
  let evaluated = evaluatePharmacies(matching, options, false).sort(compareRankedPharmacies);

  // Check if we have zero pharmacies in radius OR zero non-out-of-stock matches within radius
  const hasViableResult = evaluated.some((r) => r.match_tier !== 'out_of_stock');

  if (evaluated.length > 0 && hasViableResult) {
    return {
      results: evaluated,
      effective_radius_km: options.radiusKm,
      fallback_applied: false,
      fallback_reason: null,
    };
  }

  // Smart fallback: step-expand radius and surface open / 24x7 options without implying confirmed stock
  const radiusSteps = [5, 10, 15, 25, 50].filter((r) => r > options.radiusKm);
  for (const stepRadius of radiusSteps) {
    const expanded = verifiedPharmacies.filter((p) => {
      const dist = haversineKm(options.userLat, options.userLng, p.lat, p.lng);
      if (dist > stepRadius) return false;
      // In fallback, prioritize open / 24x7 pharmacies
      return isPharmacyOpenNow(p, now) || p.is_24x7;
    });

    if (expanded.length > 0) {
      const fallbackEvaluated = evaluatePharmacies(expanded, options, true).sort((a, b) => {
        // Still respect confirmed > likely, but prioritize 24/7 & open + nearest in fallback
        if (b.confirmed_count !== a.confirmed_count) return b.confirmed_count - a.confirmed_count;
        if (a.pharmacy.is_24x7 !== b.pharmacy.is_24x7) return a.pharmacy.is_24x7 ? -1 : 1;
        return a.distance_km - b.distance_km;
      });

      return {
        results: fallbackEvaluated,
        effective_radius_km: stepRadius,
        fallback_applied: true,
        fallback_reason: `No matching pharmacies found within ${options.radiusKm} km. Expanded radius to ${stepRadius} km showing open and 24/7 pharmacies. Stock shown is not guaranteed — please run a live check or call before visiting.`,
      };
    }
  }

  return {
    results: evaluated,
    effective_radius_km: options.radiusKm,
    fallback_applied: true,
    fallback_reason: `No open pharmacies found within ${options.radiusKm} km. Try widening filters or calling a 24/7 hospital pharmacy.`,
  };
}
