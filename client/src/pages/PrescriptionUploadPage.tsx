import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { Badge, Button, Card, PageHeader, useToast } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import type { MedicineMatch } from '../types';
import { saveSearchHistory } from './HomePage';

interface CandidateGroup {
  raw_token: string;
  matches: MedicineMatch[];
}

interface UploadResponse {
  id: string;
  filename: string;
  created_at: string;
  expires_at: string;
  retention_minutes: number;
  extraction_note: string;
  authenticity_disclaimer: string;
  candidates: CandidateGroup[];
}

export function PrescriptionUploadPage() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [consentGiven, setConsentGiven] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [ocrText, setOcrText] = useState('');
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletedMessage, setDeletedMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  useEffect(() => {
    if (!uploadResult) return;
    const updateTimer = () => {
      const left = Math.max(0, Math.ceil((Date.parse(uploadResult.expires_at) - Date.now()) / 1000));
      setSecondsLeft(left);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [uploadResult]);

  const submitUpload = async (useDemoSample: boolean) => {
    if (!consentGiven) {
      setError('Please check the consent box before uploading.');
      return;
    }
    setLoading(true);
    setError(null);
    setDeletedMessage(null);

    try {
      const form = new FormData();
      form.append('consent_given', 'true');
      if (file && !useDemoSample) {
        form.append('file', file);
      }
      if (useDemoSample) {
        form.append('use_demo_sample', 'true');
        const sampleText = 'Tab Dolo 650\nTab Azithral 500\nSachet Electral ORS\nCap Pan-D';
        setOcrText(sampleText);
        form.append('ocr_text', sampleText);
      } else if (ocrText.trim()) {
        form.append('ocr_text', ocrText.trim());
      }

      const res = await apiFetch<UploadResponse>('/api/prescriptions/upload', {
        method: 'POST',
        body: form,
      });

      setUploadResult(res);
      const topIds = res.candidates
        .map((c) => c.matches[0]?.medicine.id)
        .filter((id): id is string => Boolean(id));
      setSelectedIds(Array.from(new Set(topIds)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const handleReextract = async () => {
    if (!uploadResult) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ id: string; candidates: CandidateGroup[] }>(
        `/api/prescriptions/${uploadResult.id}/reextract`,
        {
          method: 'POST',
          body: JSON.stringify({ text: ocrText }),
        }
      );
      setUploadResult({ ...uploadResult, candidates: res.candidates });
      const topIds = res.candidates
        .map((c) => c.matches[0]?.medicine.id)
        .filter((id): id is string => Boolean(id));
      setSelectedIds(Array.from(new Set(topIds)));
      showToast('Re-checked text against catalog.', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-check failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteNow = async () => {
    if (!uploadResult) return;
    try {
      await apiFetch(`/api/prescriptions/${uploadResult.id}`, { method: 'DELETE' });
    } catch {
      // still clear UI state
    }
    setUploadResult(null);
    setFile(null);
    setSelectedIds([]);
    setDeletedMessage(t('rxDeletedNotice'));
    showToast(t('rxDeletedNotice'), 'info');
  };

  const handleConfirmAndSearch = async () => {
    if (!uploadResult || selectedIds.length === 0) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ confirmed_medicines: MedicineMatch['medicine'][] }>(
        `/api/prescriptions/${uploadResult.id}/confirm`,
        {
          method: 'POST',
          body: JSON.stringify({ medicine_ids: selectedIds }),
        }
      );
      saveSearchHistory(res.confirmed_medicines);
      navigate(`/results?meds=${encodeURIComponent(selectedIds.join(','))}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Confirmation failed');
    } finally {
      setLoading(false);
    }
  };

  const toggleMed = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <Card padding="lg" className="space-y-6">
        <PageHeader title={t('rxTitle')} showDemoBadge />

        {/* Consent panel */}
        <section className="rounded-[14px] border border-[#38BDF8]/35 bg-[#050814] p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#00E5FF]" aria-hidden="true" />
            <div className="space-y-3">
              <div>
                <h2 className="mf-card-title">{t('rxConsentTitle')}</h2>
                <p className="mt-1 text-sm leading-[1.55] text-[#CBD5E1]">{t('rxConsentBody')}</p>
              </div>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-white">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  className="h-4 w-4 rounded border-[#00E5FF] accent-[#00E5FF]"
                />
                <span>{t('rxConsentCheckbox')}</span>
              </label>
            </div>
          </div>
        </section>

        {deletedMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-[10px] border border-[#86EFAC] bg-[#F0FDF4] p-3.5 text-sm font-medium text-[#15803D]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{deletedMessage}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[10px] border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 text-sm text-[#B91C1C]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-4">
          <div
            className={`rounded-[12px] border-2 border-dashed p-6 transition-colors duration-150 ${
              consentGiven
                ? 'border-[#00E5FF]/50 bg-[#050814] hover:border-[#00E5FF]'
                : 'border-[#38BDF8]/20 bg-[#040610] opacity-70'
            }`}
          >
            <label
              htmlFor="rx-file-input"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 text-center"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#00E5FF]/50 bg-[#071128] text-[#00E5FF]">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold text-white">{t('rxUploadDrop')}</span>
              <span className="text-xs text-[#94A3B8]">
                {file ? `Selected: ${file.name}` : 'PNG, JPG, WebP (max 5 MB)'}
              </span>
              <input
                id="rx-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={!consentGiven}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
          </div>

          <div>
            <label htmlFor="rx-ocr-text" className="block text-sm font-medium text-[#E2E8F0]">
              {t('rxEditTextLabel')}
            </label>
            <textarea
              id="rx-ocr-text"
              rows={3}
              disabled={!consentGiven}
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              placeholder="Optional: paste or adjust medicine lines (e.g. Dolo 650, Azithral 500, Electral ORS)"
              className="mt-1.5 w-full rounded-[12px] border border-[#38BDF8]/35 bg-[#050814] p-3 text-sm text-white placeholder:text-[#64748B] transition-colors duration-150 focus:border-[#00E5FF] disabled:opacity-60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              loading={loading}
              disabled={!consentGiven || (!file && !ocrText.trim())}
              onClick={() => submitUpload(false)}
            >
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('rxExtractBtn')}</span>
            </Button>

            <Button
              variant="secondary"
              disabled={!consentGiven || loading}
              onClick={() => submitUpload(true)}
            >
              <span>{t('rxUseSampleBtn')}</span>
            </Button>
          </div>
        </div>

        {uploadResult && (
          <section className="space-y-4 border-t border-[#38BDF8]/20 pt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h2 className="mf-section-title">
                  Confirm extracted medicines ({uploadResult.filename})
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">{uploadResult.extraction_note}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Badge tone="neutral">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Auto-deletes in {Math.floor(secondsLeft / 60)}m {secondsLeft % 60}s
                  </span>
                </Badge>
                <Button variant="danger" size="sm" onClick={handleDeleteNow}>
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('rxDeleteBtn')}</span>
                </Button>
              </div>
            </div>

            <div className="rounded-[10px] border border-[#FCD34D] bg-[#FFFBEB] p-3.5 text-xs font-medium text-[#92400E]">
              {uploadResult.authenticity_disclaimer}
            </div>

            <div>
              <Button variant="secondary" size="sm" onClick={handleReextract} disabled={loading}>
                {t('rxReextractBtn')}
              </Button>
            </div>

            {uploadResult.candidates.length === 0 ? (
              <p className="text-sm text-[#CBD5E1]">
                No catalog matches found yet. Enter medicine names in the text box above and click{' '}
                <strong>{t('rxReextractBtn')}</strong>.
              </p>
            ) : (
              <ul className="divide-y divide-[#38BDF8]/15 rounded-[14px] border border-[#38BDF8]/30 bg-[#050814]">
                {uploadResult.candidates.map((group) => {
                  const med = group.matches[0]?.medicine;
                  if (!med) return null;
                  const checked = selectedIds.includes(med.id);
                  return (
                    <li
                      key={med.id}
                      className="p-4 transition-colors duration-150 hover:bg-white/5"
                    >
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMed(med.id)}
                          className="mt-1 h-4 w-4 rounded border-[#00E5FF] accent-[#00E5FF]"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#F8FAFC]">{med.generic_name}</span>
                            <span className="text-sm text-[#94A3B8]">{med.form_strength}</span>
                            <span className="text-xs text-[#94A3B8]">
                              (matched from &ldquo;{group.raw_token}&rdquo;)
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#CBD5E1]">
                            <span>{med.telugu_name}</span>
                            <span aria-hidden="true">·</span>
                            <span>{med.schedule_class}</span>
                            {med.prescription_required && (
                              <Badge tone="amber" nowrap={false}>
                                {t('rxRequiredBadge')}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex justify-end pt-2">
              <Button
                variant="primary"
                size="lg"
                disabled={selectedIds.length === 0}
                loading={loading}
                onClick={handleConfirmAndSearch}
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t('rxConfirmAndSearchBtn')} ({selectedIds.length})
                </span>
              </Button>
            </div>
          </section>
        )}
      </Card>
    </div>
  );
}
