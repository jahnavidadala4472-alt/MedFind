import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_MEDICINES, SEED_PHARMACIES } from '../db/seedData.js';
import { rankPharmaciesForSearch } from '../domain/ranking.js';
import type { InventoryRecord } from '../types.js';

const threeMeds = [
  SEED_MEDICINES.find((m) => m.id === 'med-paracetamol-650')!,
  SEED_MEDICINES.find((m) => m.id === 'med-azithromycin-500')!,
  SEED_MEDICINES.find((m) => m.id === 'med-ors-who')!,
];

test('multi-medicine search distinguishes full (3/3) from partial (2/3) matches and ranks full first', () => {
  const now = new Date('2026-12-07T12:00:00.000Z');
  const recent = new Date(now.getTime() - 20 * 60_000).toISOString();

  const inv = new Map<string, InventoryRecord>();
  const setInv = (
    pharmacyId: string,
    medId: string,
    raw_status: InventoryRecord['raw_status'],
    source = 'pharmacy_dashboard'
  ) => {
    inv.set(`${pharmacyId}::${medId}`, {
      id: `${pharmacyId}-${medId}`,
      pharmacy_id: pharmacyId,
      medicine_id: medId,
      raw_status,
      source,
      confirmed_at: raw_status === 'likely' ? null : recent,
      updated_at: recent,
      is_demo: true,
    });
  };

  // pharm-02 is closer, but has only 2 of 3 confirmed (ORS out of stock)
  setInv('pharm-02', 'med-paracetamol-650', 'confirmed');
  setInv('pharm-02', 'med-azithromycin-500', 'confirmed');
  setInv('pharm-02', 'med-ors-who', 'out_of_stock');

  // pharm-03 is slightly farther, has 3 of 3 confirmed (Full match)
  setInv('pharm-03', 'med-paracetamol-650', 'confirmed');
  setInv('pharm-03', 'med-azithromycin-500', 'confirmed');
  setInv('pharm-03', 'med-ors-who', 'confirmed');

  // pharm-04 has 1 of 3 likely
  setInv('pharm-04', 'med-paracetamol-650', 'likely', 'demo_baseline');

  const output = rankPharmaciesForSearch({
    pharmacies: SEED_PHARMACIES.slice(0, 5),
    medicines: threeMeds,
    inventoryByKey: inv,
    userLat: 17.4139,
    userLng: 78.4384,
    radiusKm: 10,
    now,
  });

  assert.equal(output.fallback_applied, false);
  assert.equal(output.results[0].pharmacy.id, 'pharm-03');
  assert.equal(output.results[0].match_tier, 'full');
  assert.equal(output.results[0].confirmed_count, 3);
  assert.equal(output.results[0].missing_medicines.length, 0);

  assert.equal(output.results[1].pharmacy.id, 'pharm-02');
  assert.equal(output.results[1].match_tier, 'partial');
  assert.equal(output.results[1].confirmed_count, 2);
  assert.equal(output.results[1].missing_medicines.length, 1);
  assert.equal(output.results[1].missing_medicines[0].id, 'med-ors-who');
});

test('smart fallback expands radius when no pharmacies exist within small initial radius', () => {
  const now = new Date('2026-12-07T12:00:00.000Z');
  const inv = new Map<string, InventoryRecord>();

  // Center at Gachibowli edge with tiny 0.5 km radius where 0 pharmacies exist
  const output = rankPharmaciesForSearch({
    pharmacies: SEED_PHARMACIES,
    medicines: [threeMeds[0]],
    inventoryByKey: inv,
    userLat: 17.4401,
    userLng: 78.3489,
    radiusKm: 0.5,
    now,
  });

  // Note: pharm-10 is right at (17.4401, 78.3489) so let's test an empty point 4km away from nearest
  const farOutput = rankPharmaciesForSearch({
    pharmacies: SEED_PHARMACIES,
    medicines: [threeMeds[0]],
    inventoryByKey: inv,
    userLat: 17.5,
    userLng: 78.45,
    radiusKm: 1,
    now,
  });

  assert.equal(output.results.length >= 1, true);
  assert.equal(farOutput.fallback_applied, true);
  assert.ok(farOutput.effective_radius_km > 1);
  assert.ok(farOutput.results.every((r) => r.is_fallback));
  assert.ok(farOutput.results.every((r) => r.confirmed_count === 0));
});
