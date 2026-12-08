import {
  Activity,
  Clock,
  Flag,
  MapPin,
  Navigation,
  Phone,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { apiFetch } from '../api/client';
import { useLanguage } from '../i18n/LanguageContext';
import type { RankedPharmacyResult } from '../types';
import { DemoDataBadge } from './DemoDataBadge';
import { StatusBadge } from './StatusBadge';
import { InfoTooltip } from './Tooltip';
import { Badge, Button, Card, Input, useToast } from './ui';

interface Props {
  result: RankedPharmacyResult;
  rankIndex: number;
  selected: boolean;
  onSelect: () => void;
  onCheckLiveStock: (result: RankedPharmacyResult) => void;
}

export function PharmacyCard({
  result,
  rankIndex,
  selected,
  onSelect,
  onCheckLiveStock,
}: Props) {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { pharmacy } = result;
  const [reporting, setReporting] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reportDone, setReportDone] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);

  const rawPhone = pharmacy.phone_placeholder.replace(/\s*\(Demo\)/i, '').trim();
  const directionsUrl = `https://www.openstreetmap.org/directions?to=${pharmacy.lat}%2C${pharmacy.lng}`;

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportText.trim()) return;
    setSubmittingReport(true);
    try {
      await apiFetch('/api/pharmacies/feedback', {
        method: 'POST',
        body: JSON.stringify({
          pharmacy_id: pharmacy.id,
          medicine_id: result.medicine_stocks[0]?.medicine_id,
          report_type: 'stock_mismatch',
          message: reportText,
        }),
      });
      setReportDone(true);
      setReporting(false);
      setReportText('');
      showToast('Issue report logged for admin review.', 'success');
    } catch {
      showToast('Could not submit report. Please try again.', 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  const matchPct =
    result.total_requested > 0
      ? Math.round((result.confirmed_count / result.total_requested) * 100)
      : 0;

  return (
    <Card
      as="article"
      padding="md"
      onClick={onSelect}
      className={`cursor-pointer transition-all duration-150 ${
        selected
          ? 'border-[#00E5FF] ring-1 ring-[#00E5FF]/60 shadow-[0_0_28px_rgba(0,229,255,0.28)]'
          : 'hover:border-[#00E5FF]/55'
      }`}
    >
      {/* Header row */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="hud-orb inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
              {rankIndex + 1}
            </span>
            <h3 className="mf-card-title text-lg leading-snug">{pharmacy.name}</h3>
            <DemoDataBadge />
          </div>
          <p className="mt-1.5 flex items-start gap-1.5 text-sm text-[#CBD5E1]">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#00E5FF]" aria-hidden="true" />
            <span>
              {pharmacy.address} ·{' '}
              <strong className="text-white">{result.distance_km} km</strong>
            </span>
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {pharmacy.is_24x7 && (
            <span className="hud-pill-pink inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold text-white">
              {t('badge24x7')}
            </span>
          )}
          <Badge tone={result.is_open ? 'green' : 'neutral'}>
            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{result.is_open ? t('openNow') : t('closedNow')}</span>
          </Badge>
        </div>
      </div>

      {/* Multi-medicine match progress bar */}
      {result.total_requested > 1 && (
        <div className="mt-3 rounded-[14px] border border-[#38BDF8]/30 bg-[#050814] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {result.match_tier === 'full' ? (
                <Badge tone="green">
                  {t('fullMatch')} ({result.confirmed_count} {t('ofLabel')} {result.total_requested})
                </Badge>
              ) : result.match_tier === 'partial' ? (
                <Badge tone="blue">
                  {t('partialMatch')} ({result.confirmed_count} {t('ofLabel')}{' '}
                  {result.total_requested})
                </Badge>
              ) : (
                <Badge tone="neutral">
                  0 {t('ofLabel')} {result.total_requested} {t('statusConfirmed')}
                </Badge>
              )}
            </div>
            <span className="text-xs font-semibold text-[#67E8F9]">
              {result.confirmed_count} {t('ofLabel')} {result.total_requested} available
            </span>
          </div>

          <div
            className="mt-2 h-2.5 w-full overflow-hidden rounded-full border border-[#38BDF8]/25 bg-[#080D20] p-[1px]"
            role="progressbar"
            aria-valuenow={result.confirmed_count}
            aria-valuemin={0}
            aria-valuemax={result.total_requested}
            aria-label={`${result.confirmed_count} of ${result.total_requested} medicines available`}
          >
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                result.match_tier === 'full'
                  ? 'bg-[#22C55E]'
                  : 'neon-fill-bar'
              }`}
              style={{ width: `${matchPct}%` }}
            />
          </div>

          {result.missing_medicines.length > 0 && (
            <p className="mt-2 text-xs text-[#CBD5E1]">
              <strong className="text-white">{t('missingLabel')}</strong>{' '}
              {result.missing_medicines.map((m) => m.generic_name).join(', ')}
            </p>
          )}
        </div>
      )}

      {/* Per-medicine stock list */}
      <ul className="mt-3 divide-y divide-[#38BDF8]/15 rounded-[14px] border border-[#38BDF8]/25 bg-[#050814]">
        {result.medicine_stocks.map((item) => (
          <li
            key={item.medicine_id}
            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-white">{item.generic_name}</span>
                <span className="text-xs text-[#94A3B8]">{item.form_strength}</span>
                {item.prescription_required && (
                  <Badge tone="amber" nowrap={false}>
                    {t('rxRequiredBadge')}
                  </Badge>
                )}
              </div>
            </div>
            <StatusBadge stock={item.stock} />
          </li>
        ))}
      </ul>

      {/* Why this pharmacy & Reliability */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#38BDF8]/20 bg-[#080D20] px-3 py-2 text-xs text-[#CBD5E1]">
        <div className="flex items-start gap-1.5">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00E5FF]" aria-hidden="true" />
          <span>
            <strong className="text-white">{t('whyThisPharmacy')}:</strong>{' '}
            {result.why_this_pharmacy}
          </span>
        </div>
        <div className="flex items-center gap-1 font-medium text-white">
          <span>
            {t('responseRateLabel')}: {pharmacy.response_rate}%
          </span>
          <InfoTooltip text={t('responseRateTooltip')} label={t('responseRateTooltip')} />
        </div>
      </div>

      {/* Actions */}
      <div
        className="mt-4 flex flex-wrap items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <Button variant="primary" size="md" onClick={() => onCheckLiveStock(result)}>
          <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('checkLiveStockBtn')}</span>
        </Button>

        <a
          href={`tel:${rawPhone}`}
          aria-label={`Call ${pharmacy.name} (${pharmacy.phone_placeholder})`}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#080D20] px-4 py-2 text-sm font-semibold text-white shadow-[0_0_14px_rgba(0,229,255,0.12)] transition-all duration-150 hover:border-[#00E5FF] hover:bg-[#0D1633]"
        >
          <Phone className="h-4 w-4 shrink-0 text-[#00E5FF]" aria-hidden="true" />
          <span>
            {t('callBtn')} · {pharmacy.phone_placeholder}
          </span>
        </a>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Directions to ${pharmacy.name}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#080D20] px-4 py-2 text-sm font-semibold text-white shadow-[0_0_14px_rgba(0,229,255,0.12)] transition-all duration-150 hover:border-[#00E5FF] hover:bg-[#0D1633]"
        >
          <Navigation className="h-4 w-4 shrink-0 text-[#A855F7]" aria-hidden="true" />
          <span>{t('directionsBtn')}</span>
        </a>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setReporting((v) => !v)}
          className="ml-auto text-xs"
        >
          <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('reportMismatchBtn')}</span>
        </Button>
      </div>

      {reportDone && (
        <p className="mt-2 text-xs font-semibold text-[#4ADE80]">
          Thank you — your report has been logged for admin review.
        </p>
      )}

      {reporting && (
        <form
          onSubmit={submitReport}
          onClick={(e) => e.stopPropagation()}
          className="mt-3 flex flex-col gap-2 rounded-[14px] border border-[#38BDF8]/30 bg-[#050814] p-3 sm:flex-row sm:items-center"
        >
          <Input
            type="text"
            value={reportText}
            onChange={(e) => setReportText(e.target.value)}
            placeholder="Describe inaccurate stock or hours..."
            aria-label="Issue description"
          />
          <Button type="submit" variant="teal" size="md" loading={submittingReport}>
            Submit
          </Button>
        </form>
      )}
    </Card>
  );
}
