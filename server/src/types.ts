export type UserRole = 'user' | 'pharmacy' | 'admin';

export type ScheduleClass = 'OTC' | 'Schedule H' | 'Schedule H1' | 'Schedule X';

export type RawInventoryStatus =
  | 'confirmed'
  | 'limited'
  | 'likely'
  | 'unverified'
  | 'out_of_stock';

export type EffectiveStockStatus =
  | 'confirmed'
  | 'likely'
  | 'unverified'
  | 'out_of_stock';

export type AuditSource =
  | 'live_check_response'
  | 'pharmacy_dashboard'
  | 'demo_confirmed_seed'
  | 'demo_baseline'
  | 'admin_override'
  | 'system_unverified';

export interface MedicineRecord {
  id: string;
  generic_name: string;
  brand_names: string[];
  salt_name: string;
  telugu_name: string;
  telugu_transliteration: string;
  aliases: string[];
  form_strength: string;
  category: string;
  schedule_class: ScheduleClass;
  prescription_required: boolean;
}

export interface PharmacyRecord {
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

export interface InventoryRecord {
  id: string;
  pharmacy_id: string;
  medicine_id: string;
  raw_status: RawInventoryStatus;
  source: AuditSource | string;
  confirmed_at: string | null;
  updated_at: string;
  is_demo: boolean;
}

export interface ResolvedStockStatus {
  status: EffectiveStockStatus;
  is_limited: boolean;
  confirmed_at: string | null;
  source: string;
  expired: boolean;
  expired_from: RawInventoryStatus | null;
  last_confirmed_at: string | null;
}

export type StockCheckStatus = 'sent' | 'delivered' | 'responded' | 'timed_out';
export type PharmacyCheckResponse =
  | 'available'
  | 'limited'
  | 'out_of_stock'
  | 'unable_to_respond';
