import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_MEDICINES } from '../db/seedData.js';
import {
  extractCandidateMedicinesFromText,
  matchMedicines,
  normalizeQueryText,
} from '../domain/normalize.js';
import { detectMedicalAdviceIntent } from '../domain/safety.js';

test('normalizeQueryText handles Telugu script, transliterations, and misspellings', () => {
  assert.equal(normalizeQueryText('పారాసెటమాల్'), 'paracetamol');
  assert.equal(normalizeQueryText('jwaram'), 'paracetamol');
  assert.equal(normalizeQueryText('paracetmol'), 'paracetamol');
  assert.equal(normalizeQueryText('azithromicin'), 'azithromycin');
  assert.equal(normalizeQueryText('citrizine'), 'cetirizine');
  assert.equal(normalizeQueryText('Dolo-650'), 'dolo 650');
});

test('matchMedicines resolves generic, brand, Telugu script, and fuzzy typos', () => {
  const teluguMatches = matchMedicines('పారాసెటమాల్', SEED_MEDICINES);
  assert.ok(teluguMatches.length > 0);
  assert.equal(teluguMatches[0].medicine.id, 'med-paracetamol-650');

  const typoMatches = matchMedicines('paracetmol', SEED_MEDICINES);
  assert.ok(typoMatches.length > 0);
  assert.equal(typoMatches[0].medicine.id, 'med-paracetamol-650');

  const brandMatches = matchMedicines('Dolo 650', SEED_MEDICINES);
  assert.equal(brandMatches[0].medicine.id, 'med-paracetamol-650');

  const inhalerMatches = matchMedicines('asthalin', SEED_MEDICINES);
  assert.equal(inhalerMatches[0].medicine.id, 'med-salbutamol-inhaler');
});

test('extractCandidateMedicinesFromText extracts multi-medicine lines from prescriptions', () => {
  const text = 'Tab Dolo 650\nTab Azithral 500\nSachet Electral ORS';
  const candidates = extractCandidateMedicinesFromText(text, SEED_MEDICINES);
  const ids = candidates.map((c) => c.matches[0]?.medicine.id);
  assert.ok(ids.includes('med-paracetamol-650'));
  assert.ok(ids.includes('med-azithromycin-500'));
  assert.ok(ids.includes('med-ors-who'));
});

test('detectMedicalAdviceIntent flags dosage, diagnosis, and substitution requests', () => {
  assert.equal(detectMedicalAdviceIntent('paracetamol dosage for child').isAdviceQuery, true);
  assert.equal(detectMedicalAdviceIntent('substitute for augmentin').isAdviceQuery, true);
  assert.equal(detectMedicalAdviceIntent('పారాసెటమాల్ మోతాదు').isAdviceQuery, true);
  assert.equal(detectMedicalAdviceIntent('paracetamol 650').isAdviceQuery, false);
});
