export const SAFETY_DISCLAIMER = {
  en: 'MedFind shows medicine availability only. It is not medical advice. For dosage, diagnosis, or treatment questions, consult a qualified doctor or pharmacist.',
  te: 'MedFind మందుల లభ్యత సమాచారాన్ని మాత్రమే చూపిస్తుంది. ఇది వైద్య సలహా కాదు. మోతాదు, వ్యాధి నిర్ధారణ లేదా చికిత్స కోసం అర్హత కలిగిన డాక్టర్ లేదా ఫార్మసిస్ట్‌ను సంప్రదించండి.',
};

const ADVICE_PATTERNS: RegExp[] = [
  /\b(dosage|dose|how much|how many mg|mg per kg|frequency|times a day)\b/i,
  /\b(substitute|substitution|alternative for|replace|instead of|equivalent medicine)\b/i,
  /\b(diagnose|diagnosis|treatment for|cure for|medicine for fever|what should i take|can i take|is it safe)\b/i,
  /\b(side effects|overdose|interaction|contraindication)\b/i,
  /(మోతాదు|ప్రత్యామ్నాయం|చికిత్స|ఏ మందు వేసుకోవాలి|సైడ్ ఎఫెక్ట్స్)/i,
];

export interface AdviceGuardResult {
  isAdviceQuery: boolean;
  messageEn?: string;
  messageTe?: string;
}

export function detectMedicalAdviceIntent(query: string): AdviceGuardResult {
  const trimmed = query.trim();
  if (!trimmed) return { isAdviceQuery: false };

  for (const pattern of ADVICE_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        isAdviceQuery: true,
        messageEn:
          'MedFind cannot recommend dosages, diagnoses, or medicine substitutions. Please consult a qualified doctor or licensed pharmacist. You can still search for a specific medicine name by typing it directly.',
        messageTe:
          'MedFind మోతాదు, వ్యాధి నిర్ధారణ లేదా మందుల ప్రత్యామ్నాయాలను సూచించదు. దయచేసి అర్హత కలిగిన డాక్టర్ లేదా ఫార్మసిస్ట్‌ను సంప్రదించండి. మీరు నిర్దిష్ట మందు పేరును నేరుగా శోధించవచ్చు.',
      };
    }
  }
  return { isAdviceQuery: false };
}
