import React, { createContext, useContext, useState } from 'react';
import { TRANSLATIONS, type Language, type TranslationKey } from './translations';

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('medfind_lang');
    return saved === 'te' ? 'te' : 'en';
  });

  const setLang = (next: Language) => {
    setLangState(next);
    localStorage.setItem('medfind_lang', next);
    document.documentElement.lang = next === 'te' ? 'te' : 'en';
  };

  const toggleLang = () => setLang(lang === 'en' ? 'te' : 'en');

  const t = (key: TranslationKey) => TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key];

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
