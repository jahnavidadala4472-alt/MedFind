export type UserRole = 'user' | 'pharmacy' | 'admin';

export interface AuthUser {
  id?: string;
  sub?: string;
  email: string;
  name: string;
  role: UserRole;
  pharmacy_id: string | null;
}

export interface Medicine {
  id: string;
  generic_name: string;
  brand_names: string[];
  salt_name: string;
  telugu_name: string;
  telugu_transliteration: string;
  aliases: string[];
  form_strength: string;
  category: string;
  schedule_class: 'OTC' | 'Schedule H' | 'Schedule H1' | 'Schedule X';
  prescription_required: boolean;
}

export interface MedicineMatch {
  medicine: Medicine;
  score: number;
  match_reason: string;
  matched_term: string;
}

export type EffectiveStockStatus = 'confirmed' | 'likely' | 'unverified' | 'out_of_stock';

export interface ResolvedStock {
  status: EffectiveStockStatus;
  is_limited: boolean;
  confirmed_at: string | null;
  source: string;
  expired: boolean;
  expired_from: string | null;
  last_confirmed_at: string | null;
}

export interface Pharmacy {
  id: string;
  name: string;
  area: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  phone_placeholder: string;
  open_time: string;
  close_time: string;
  is_24x7: boolean;
  temporarily_closed: boolean;
  verified_status: 'verified' | 'pending' | 'rejected';
  response_rate: number;
  avg_response_minutes: number;
  is_demo: boolean;
}

export interface MedicineStockItem {
  medicine_id: string;
  generic_name: string;
  form_strength: string;
  telugu_name: string;
  prescription_required: boolean;
  schedule_class: string;
  stock: ResolvedStock;
}

export interface RankedPharmacyResult {
  pharmacy: Pharmacy;
  distance_km: number;
  is_open: boolean;
  medicine_stocks: MedicineStockItem[];
  confirmed_count: number;
  likely_count: number;
  unverified_count: number;
  out_of_stock_count: number;
  total_requested: number;
  match_tier: 'full' | 'partial' | 'likely_only' | 'unverified' | 'out_of_stock';
  missing_medicines: Array<{ id: string; generic_name: string; status: string }>;
  why_this_pharmacy: string;
  is_fallback: boolean;
}

export interface PharmacySearchResponse {
  is_demo: boolean;
  confirmation_ttl_minutes: number;
  center: { lat: number; lng: number };
  requested_medicines: Medicine[];
  effective_radius_km: number;
  fallback_applied: boolean;
  fallback_reason: string | null;
  results: RankedPharmacyResult[];
}

export interface StockCheckRequest {
  id: string;
  pharmacy_id: string;
  pharmacy_name: string;
  pharmacy_phone: string;
  medicine_ids: string[];
  medicines: Array<{
    id: string;
    generic_name: string;
    form_strength: string;
    prescription_required: boolean;
  }>;
  status: 'sent' | 'delivered' | 'responded' | 'timed_out';
  pharmacy_response: 'available' | 'limited' | 'out_of_stock' | 'unable_to_respond' | null;
  response_note: string | null;
  created_at: string;
  delivered_at: string | null;
  responded_at: string | null;
  expires_at: string;
  remaining_seconds: number;
}
