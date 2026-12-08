import { Check, Mic, Plus, Search, ShieldAlert, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { useLanguage } from '../i18n/LanguageContext';
import type { Medicine, MedicineMatch } from '../types';
import { Badge, Button, Card } from './ui';

interface Props {
  selectedMedicines: Medicine[];
  onChangeSelected: (meds: Medicine[]) => void;
  onSubmitSearch: (meds: Medicine[], rawQuery: string) => void;
  compact?: boolean;
}

export function MedicineSearchBar({
  selectedMedicines,
  onChangeSelected,
  onSubmitSearch,
  compact = false,
}: Props) {
  const { lang, t } = useLanguage();
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<MedicineMatch[]>([]);
  const [adviceWarning, setAdviceWarning] = useState<string | null>(null);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setMatches([]);
      setAdviceWarning(null);
      return;
    }

    const timer = setTimeout(() => {
      setLoadingMatches(true);
      apiFetch<{
        matches: MedicineMatch[];
        advice_guard: { isAdviceQuery: boolean; messageEn?: string; messageTe?: string };
      }>(`/api/medicines/match?q=${encodeURIComponent(trimmed)}`)
        .then((res) => {
          if (res.advice_guard?.isAdviceQuery) {
            setAdviceWarning(
              lang === 'te'
                ? res.advice_guard.messageTe || ''
                : res.advice_guard.messageEn || ''
            );
            setMatches([]);
          } else {
            setAdviceWarning(null);
            setMatches(res.matches);
          }
        })
        .catch(() => {
          setMatches([]);
        })
        .finally(() => setLoadingMatches(false));
    }, 180);

    return () => clearTimeout(timer);
  }, [query, lang]);

  const addMedicine = (med: Medicine) => {
    if (!selectedMedicines.some((m) => m.id === med.id)) {
      onChangeSelected([...selectedMedicines, med]);
    }
    setQuery('');
    setMatches([]);
  };

  const removeMedicine = (id: string) => {
    onChangeSelected(selectedMedicines.filter((m) => m.id !== id));
  };

  const handleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };

    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceMessage(t('voiceUnsupported'));
      return;
    }

    try {
      setVoiceMessage(null);
      setListening(true);
      const rec = new Recognition();
      rec.lang = lang === 'te' ? 'te-IN' : 'en-IN';
      rec.interimResults = false;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? '';
        if (transcript) setQuery(transcript);
      };
      rec.onerror = () => {
        setVoiceMessage(t('voiceUnsupported'));
        setListening(false);
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setVoiceMessage(t('voiceUnsupported'));
      setListening(false);
    }
  };

  const handleSearchClick = () => {
    if (selectedMedicines.length > 0) {
      onSubmitSearch(selectedMedicines, query);
    } else if (matches.length > 0) {
      const top = [matches[0].medicine];
      onChangeSelected(top);
      onSubmitSearch(top, query);
    }
  };

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <div className="relative flex-1">
          <label htmlFor="med-search-input" className="sr-only">
            {t('searchPlaceholder')}
          </label>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#00E5FF]"
            aria-hidden="true"
          />
          <input
            id="med-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches.length > 0) {
                e.preventDefault();
                addMedicine(matches[0].medicine);
              }
            }}
            placeholder={t('searchPlaceholder')}
            className={`hud-well min-h-[48px] w-full rounded-full pl-11 pr-14 text-base text-white placeholder:text-[#64748B] transition-colors duration-150 focus:border-[#00E5FF] ${
              compact ? 'py-2.5' : 'py-3.5'
            }`}
            aria-autocomplete="list"
            aria-controls="medicine-match-suggestions"
          />
          <button
            type="button"
            onClick={handleVoiceSearch}
            aria-label={listening ? t('voiceListening') : t('voiceStart')}
            title={listening ? t('voiceListening') : t('voiceStart')}
            className={`absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150 ${
              listening
                ? 'bg-[#00E5FF] text-[#040610]'
                : 'text-[#94A3B8] hover:bg-white/10 hover:text-[#00E5FF]'
            }`}
          >
            <Mic className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <Button
          variant="primary"
          size={compact ? 'md' : 'lg'}
          onClick={handleSearchClick}
          disabled={selectedMedicines.length === 0 && matches.length === 0}
          className="shrink-0 whitespace-nowrap"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('findPharmaciesCta')}</span>
        </Button>
      </div>

      {voiceMessage && (
        <p role="status" className="text-xs text-[#94A3B8]">
          {voiceMessage}
        </p>
      )}

      {adviceWarning && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[12px] border border-[#FCD34D] bg-[#FFFBEB] p-3.5 text-sm text-[#92400E]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <p>{adviceWarning}</p>
        </div>
      )}

      {(loadingMatches || matches.length > 0) && (
        <Card
          padding="none"
          id="medicine-match-suggestions"
          role="region"
          aria-label={t('confirmMatchesHeading')}
          className="overflow-hidden border-[#00E5FF]/35"
        >
          <div className="border-b border-[#38BDF8]/20 bg-[#050814] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[#67E8F9]">
            {t('confirmMatchesHeading')}
          </div>
          {loadingMatches ? (
            <div className="px-4 py-3 text-sm text-[#CBD5E1]">Matching catalog...</div>
          ) : (
            <ul className="divide-y divide-[#38BDF8]/15">
              {matches.map((m) => {
                const isAdded = selectedMedicines.some((s) => s.id === m.medicine.id);
                return (
                  <li
                    key={m.medicine.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-white/[0.04]"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{m.medicine.generic_name}</span>
                        <span className="text-sm text-[#94A3B8]">{m.medicine.form_strength}</span>
                        <Badge tone="teal">{m.match_reason}</Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                        <span>{m.medicine.telugu_name}</span>
                        <span aria-hidden="true">·</span>
                        <span>Brands: {m.medicine.brand_names.slice(0, 3).join(', ')}</span>
                        {m.medicine.prescription_required && (
                          <Badge tone="amber" nowrap={false}>
                            {t('rxRequiredBadge')}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <Button
                      variant={isAdded ? 'softGreen' : 'primary'}
                      size="sm"
                      onClick={() => addMedicine(m.medicine)}
                      disabled={isAdded}
                      className={isAdded ? 'opacity-100' : ''}
                    >
                      {isAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('addedBadge')}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('addMedicineBtn')}</span>
                        </>
                      )}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {selectedMedicines.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">
            {t('selectedMedicinesHeading')} ({selectedMedicines.length}):
          </span>
          {selectedMedicines.map((med) => (
            <span
              key={med.id}
              className="hud-pill-glow inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-full px-3.5 py-1 text-sm font-medium leading-[1.4] text-white"
            >
              <span className="truncate">
                {med.generic_name} ({med.form_strength})
              </span>
              {med.prescription_required && (
                <span className="shrink-0 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                  Rx
                </span>
              )}
              <button
                type="button"
                onClick={() => removeMedicine(med.id)}
                aria-label={`Remove ${med.generic_name}`}
                className="ml-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#94A3B8] transition-colors duration-150 hover:bg-white/15 hover:text-[#00E5FF]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
          <Button variant="ghost" size="sm" onClick={() => onChangeSelected([])} className="underline">
            {t('clearAll')}
          </Button>
        </div>
      )}
    </div>
  );
}
