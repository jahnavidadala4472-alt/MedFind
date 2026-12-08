import type { MedicineRecord } from '../types.js';

const TELUGU_PHONETIC_MAP: Record<string, string> = {
  // Common Telugu medical words / transliterations -> canonical tokens
  'పారాసెటమాల్': 'paracetamol',
  'పారసెటమాల్': 'paracetamol',
  'జ్వరం': 'paracetamol jwaram',
  'జ్వరం మాత్ర': 'paracetamol',
  'దగ్గు': 'cough syrup',
  'వాంతులు': 'ondansetron',
  'కడుపు నొప్పి': 'dicyclomine pantoprazole',
  'గ్యాస్': 'pantoprazole',
  'ఎసిడిటీ': 'pantoprazole omeprazole',
  'అలెర్జీ': 'cetirizine',
  'షుగర్': 'metformin insulin',
  'బీపీ': 'amlodipine telmisartan',
  'శ్వాస': 'salbutamol',
  'ఆస్తమా': 'salbutamol budesonide',
  'యాంటీబయాటిక్': 'azithromycin amoxicillin',
  'ఓఆర్ఎస్': 'ors',
  'ఇన్సులిన్': 'insulin',
  'jwaram': 'paracetamol',
  'jwaramgoli': 'paracetamol',
  'jwarammatra': 'paracetamol',
  'daggu': 'dextromethorphan ambroxol',
  'vaanthulu': 'ondansetron',
  'vanthulu': 'ondansetron',
  'gas': 'pantoprazole',
  'acidity': 'pantoprazole',
  'sugar': 'metformin',
  'bp': 'amlodipine',
  'allergy': 'cetirizine',
  'asthma': 'salbutamol',
  'neerasam': 'ors',
  'virechanalu': 'ors loperamide',
};

const SPELLING_NORMALIZATIONS: Array<[RegExp, string]> = [
  [/\bparacet[ao]m[ao]l\b/g, 'paracetamol'],
  [/\bparacitamol\b/g, 'paracetamol'],
  [/\bparacetmol\b/g, 'paracetamol'],
  [/\bacetaminofen\b/g, 'acetaminophen'],
  [/\bazithrom[iy]c[iy]n\b/g, 'azithromycin'],
  [/\bazitromycin\b/g, 'azithromycin'],
  [/\bamox[iy]c[iy]l[iy]?n\b/g, 'amoxicillin'],
  [/\bamoxilin\b/g, 'amoxicillin'],
  [/\bcet[ie]r[ie]z[ie]ne\b/g, 'cetirizine'],
  [/\bcitrizine\b/g, 'cetirizine'],
  [/\bpantoprazol[e]?\b/g, 'pantoprazole'],
  [/\bomeprazol[e]?\b/g, 'omeprazole'],
  [/\bmetform[ie]n\b/g, 'metformin'],
  [/\batorvast[ae]t[ie]n\b/g, 'atorvastatin'],
  [/\batorvastin\b/g, 'atorvastatin'],
  [/\bibuprof[ea]n\b/g, 'ibuprofen'],
  [/\bibuprofan\b/g, 'ibuprofen'],
  [/\bdomperidon[e]?\b/g, 'domperidone'],
  [/\bondansetron\b/g, 'ondansetron'],
  [/\bondensetron\b/g, 'ondansetron'],
  [/\bsalbut[ao]mol\b/g, 'salbutamol'],
  [/\bepinephrin[e]?\b/g, 'epinephrine'],
  [/\badrenalin[e]?\b/g, 'epinephrine'],
  [/\binsul[iy]ne?\b/g, 'insulin'],
  [/\bamlodip[ie]ne\b/g, 'amlodipine'],
  [/\bdiclofen[ae]c\b/g, 'diclofenac'],
  [/\bciproflox[ae]c[ie]n\b/g, 'ciprofloxacin'],
  [/\bdolo\s*650\b/g, 'dolo 650'],
  [/\bpan\s*d\b/g, 'pan d'],
  [/\bpan\s*40\b/g, 'pan 40'],
];

/**
 * Normalizes Latin, misspelled, brand, salt, or Telugu input into a clean comparable string.
 */
export function normalizeQueryText(input: string): string {
  const nfc = input.normalize('NFC').trim().toLowerCase();
  if (!nfc) return '';

  // Check exact Telugu/colloquial map first
  if (TELUGU_PHONETIC_MAP[nfc]) {
    return TELUGU_PHONETIC_MAP[nfc];
  }

  let cleaned = nfc
    .replace(/[.,/#!$%^&*;:{}=\-_`~()\[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Replace any mapped Telugu tokens inside multi-word strings
  const tokens = cleaned.split(' ').map((tok) => TELUGU_PHONETIC_MAP[tok] ?? tok);
  cleaned = tokens.join(' ');

  for (const [pattern, replacement] of SPELLING_NORMALIZATIONS) {
    cleaned = cleaned.replace(pattern, replacement);
  }

  return cleaned.replace(/\s+/g, ' ').trim();
}

export function compactAlphanumeric(input: string): string {
  return normalizeQueryText(input).replace(/\s+/g, '');
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export interface MedicineMatchResult {
  medicine: MedicineRecord;
  score: number;
  match_reason: string;
  matched_term: string;
}

export function matchMedicines(
  rawQuery: string,
  catalog: MedicineRecord[],
  limit = 8
): MedicineMatchResult[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const normalized = normalizeQueryText(trimmed);
  const compactQuery = compactAlphanumeric(trimmed);
  const rawLower = trimmed.normalize('NFC').toLowerCase();

  const scored: MedicineMatchResult[] = [];

  for (const med of catalog) {
    let bestScore = 0;
    let bestReason = '';
    let bestTerm = med.generic_name;

    const consider = (candidate: string, reason: string, baseWeight: number) => {
      if (!candidate) return;
      const candRaw = candidate.normalize('NFC').toLowerCase().trim();
      const candNorm = normalizeQueryText(candidate);
      const candCompact = candNorm.replace(/\s+/g, '');

      // Exact Telugu script or exact normalized match
      if (candRaw === rawLower || candNorm === normalized || candCompact === compactQuery) {
        const s = 100 + baseWeight;
        if (s > bestScore) {
          bestScore = s;
          bestReason = reason;
          bestTerm = candidate;
        }
        return;
      }

      // Prefix match
      if (
        candRaw.startsWith(rawLower) ||
        candNorm.startsWith(normalized) ||
        candCompact.startsWith(compactQuery)
      ) {
        const s = 84 + baseWeight;
        if (s > bestScore) {
          bestScore = s;
          bestReason = `${reason} (prefix)`;
          bestTerm = candidate;
        }
        return;
      }

      // Token / substring inclusion (for queries length >= 3)
      if (normalized.length >= 3) {
        if (candNorm.includes(normalized) || normalized.includes(candNorm)) {
          const s = 72 + baseWeight;
          if (s > bestScore) {
            bestScore = s;
            bestReason = `${reason} (partial)`;
            bestTerm = candidate;
          }
          return;
        }
      }

      // Fuzzy Levenshtein on compact tokens (for queries >= 4 chars)
      if (compactQuery.length >= 4 && candCompact.length >= 4) {
        const dist = levenshteinDistance(compactQuery, candCompact);
        const maxAllowed = compactQuery.length >= 7 ? 2 : 1;
        if (dist <= maxAllowed) {
          const s = 68 - dist * 8 + baseWeight;
          if (s > bestScore) {
            bestScore = s;
            bestReason = `${reason} (fuzzy spelling)`;
            bestTerm = candidate;
          }
        } else {
          // Check word-by-word fuzzy match
          for (const word of candNorm.split(' ')) {
            if (word.length < 4) continue;
            const wDist = levenshteinDistance(compactQuery, word);
            if (wDist <= maxAllowed) {
              const s = 64 - wDist * 8 + baseWeight;
              if (s > bestScore) {
                bestScore = s;
                bestReason = `${reason} (fuzzy spelling)`;
                bestTerm = candidate;
              }
            }
          }
        }
      }
    };

    consider(med.generic_name, 'Generic name', 8);
    consider(med.telugu_name, 'Telugu name', 7);
    consider(med.telugu_transliteration, 'Telugu transliteration', 6);
    consider(med.salt_name, 'Salt composition', 5);
    for (const brand of med.brand_names) {
      consider(brand, 'Brand name', 6);
    }
    for (const alias of med.aliases) {
      consider(alias, 'Common alias', 4);
    }

    if (bestScore > 0) {
      scored.push({
        medicine: med,
        score: bestScore,
        match_reason: bestReason,
        matched_term: bestTerm,
      });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.medicine.generic_name.localeCompare(b.medicine.generic_name);
  });

  return scored.slice(0, limit);
}

/**
 * Splits a multi-medicine input string (comma/newline/semicolon/+ separated) and returns candidates per segment.
 */
export function extractCandidateMedicinesFromText(
  text: string,
  catalog: MedicineRecord[]
): Array<{ raw_token: string; matches: MedicineMatchResult[] }> {
  const segments = text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const results: Array<{ raw_token: string; matches: MedicineMatchResult[] }> = [];
  const seenMedIds = new Set<string>();

  for (const seg of segments) {
    // Try direct match first
    let matches = matchMedicines(seg, catalog, 3);
    // If line is long (e.g. "Tab Dolo 650mg 1-0-1"), scan words/bigrams
    if (matches.length === 0 || matches[0].score < 65) {
      const words = seg.split(/\s+/).filter((w) => w.length >= 3);
      const tokenMatches: MedicineMatchResult[] = [];
      for (let i = 0; i < words.length; i++) {
        const one = matchMedicines(words[i], catalog, 2);
        tokenMatches.push(...one.filter((m) => m.score >= 70));
        if (i + 1 < words.length) {
          const two = matchMedicines(`${words[i]} ${words[i + 1]}`, catalog, 2);
          tokenMatches.push(...two.filter((m) => m.score >= 72));
        }
      }
      tokenMatches.sort((a, b) => b.score - a.score);
      const deduped: MedicineMatchResult[] = [];
      const localSeen = new Set<string>();
      for (const m of tokenMatches) {
        if (!localSeen.has(m.medicine.id)) {
          localSeen.add(m.medicine.id);
          deduped.push(m);
        }
      }
      if (deduped.length > 0) matches = deduped.slice(0, 3);
    }

    if (matches.length > 0) {
      const topId = matches[0].medicine.id;
      if (!seenMedIds.has(topId)) {
        seenMedIds.add(topId);
        results.push({ raw_token: seg, matches });
      }
    }
  }

  return results;
}
