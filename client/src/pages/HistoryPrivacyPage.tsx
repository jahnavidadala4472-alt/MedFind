import { ArrowRight, History, Lock, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, PageHeader, useToast } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import type { Medicine } from '../types';

interface HistoryItem {
  medicines: Medicine[];
  at: string;
}

export function HistoryPrivacyPage() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem('medfind_history');
      return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  const clearHistory = () => {
    localStorage.removeItem('medfind_history');
    setHistory([]);
    showToast('Browser search history cleared.', 'info');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Card padding="lg" className="space-y-8">
        <PageHeader title={t('privacyTitle')} />

        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="mf-section-title flex items-center gap-2">
              <History className="h-5 w-5 text-[#00E5FF]" aria-hidden="true" />
              <span>{t('historyHeading')}</span>
            </h2>
            {history.length > 0 && (
              <Button variant="danger" size="sm" onClick={clearHistory}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('clearHistoryBtn')}</span>
              </Button>
            )}
          </div>

          {history.length === 0 ? (
            <p className="mt-3 rounded-[12px] border border-[#38BDF8]/25 bg-[#050814] p-4 text-sm text-[#CBD5E1]">
              {t('emptyHistory')}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#38BDF8]/15 rounded-[14px] border border-[#38BDF8]/30 bg-[#050814]">
              {history.map((item, idx) => (
                <li
                  key={`${item.at}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">
                      {item.medicines.map((m) => m.generic_name).join(' + ')}
                    </p>
                    <p className="text-xs text-[#94A3B8]">{new Date(item.at).toLocaleString()}</p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      navigate(
                        `/results?meds=${encodeURIComponent(
                          item.medicines.map((m) => m.id).join(',')
                        )}`
                      )
                    }
                  >
                    <span>{t('searchAgainBtn')}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border-t border-[#38BDF8]/20 pt-6">
          <h2 className="mf-section-title flex items-center gap-2">
            <Lock className="h-5 w-5 text-[#A855F7]" aria-hidden="true" />
            <span>MedFind Privacy &amp; Data Handling Policy</span>
          </h2>

          <div className="mt-4 grid gap-4 text-sm text-[#CBD5E1] sm:grid-cols-2">
            <div className="rounded-[14px] border border-[#38BDF8]/25 bg-[#050814] p-4">
              <h3 className="font-semibold text-[#F8FAFC]">1. What is collected</h3>
              <p className="mt-1 leading-[1.55]">
                MedFind collects only the medicine names you confirm, approximate search coordinates
                (area preset or optional GPS), and live stock-check requests you explicitly initiate.
                Local search history stays in your browser&apos;s storage and can be cleared anytime.
              </p>
            </div>

            <div className="rounded-[14px] border border-[#38BDF8]/25 bg-[#050814] p-4">
              <h3 className="font-semibold text-white">2. Consent for prescription uploads</h3>
              <p className="mt-1 leading-[1.55]">
                Prescription images are never processed without checking the explicit consent box.
                MedFind extracts candidate medicine names only for you to review and confirm, and
                never claims a prescription is authentic.
              </p>
            </div>

            <div className="rounded-[14px] border border-[#38BDF8]/25 bg-[#050814] p-4">
              <h3 className="font-semibold text-white">3. Retention &amp; automatic expiry</h3>
              <p className="mt-1 leading-[1.55]">
                Uploaded prescription images are retained transiently for a 15-minute demo window and
                purged automatically thereafter. Live stock confirmations expire to Unverified
                after 2 hours.
              </p>
            </div>

            <div className="rounded-[14px] border border-[#38BDF8]/25 bg-[#050814] p-4">
              <h3 className="font-semibold text-white">4. Immediate deletion &amp; safety</h3>
              <p className="mt-1 leading-[1.55]">
                You can immediately delete an uploaded prescription image from the upload review
                screen, and clear browser search history above. MedFind does not provide dosage,
                diagnosis, or substitution advice.
              </p>
            </div>
          </div>
        </section>
      </Card>
    </div>
  );
}
