import {
  Activity,
  ArrowRight,
  ChevronRight,
  Clock,
  FileText,
  Layers,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { DemoDataBadge } from '../components/DemoDataBadge';
import { MedicineSearchBar } from '../components/MedicineSearchBar';
import { Button, Card, MiniColumnChart, MultiSegmentDonut } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import type { Medicine, MedicineMatch } from '../types';

export function saveSearchHistory(medicines: Medicine[]) {
  try {
    const raw = localStorage.getItem('medfind_history');
    const prev = raw ? (JSON.parse(raw) as Array<{ medicines: Medicine[]; at: string }>) : [];
    const next = [{ medicines, at: new Date().toISOString() }, ...prev].slice(0, 15);
    localStorage.setItem('medfind_history', JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
}

export function HomePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [selectedMedicines, setSelectedMedicines] = useState<Medicine[]>([]);
  const [loadingPreset, setLoadingPreset] = useState(false);
  const [activeQuickIdx, setActiveQuickIdx] = useState(1);

  const goToResults = (meds: Medicine[]) => {
    if (meds.length === 0) return;
    saveSearchHistory(meds);
    const ids = meds.map((m) => m.id).join(',');
    navigate(`/results?meds=${encodeURIComponent(ids)}`);
  };

  const handleQuickTerm = async (term: string, idx: number) => {
    setActiveQuickIdx(idx);
    setLoadingPreset(true);
    try {
      const res = await apiFetch<{ matches: MedicineMatch[] }>(
        `/api/medicines/match?q=${encodeURIComponent(term)}`
      );
      if (res.matches.length > 0) {
        const med = res.matches[0].medicine;
        if (!selectedMedicines.some((m) => m.id === med.id)) {
          setSelectedMedicines((prev) => [...prev, med]);
        }
      }
    } finally {
      setLoadingPreset(false);
    }
  };

  const handleThreeMedPreset = async () => {
    setLoadingPreset(true);
    try {
      const terms = ['paracetamol', 'azithromycin', 'ors'];
      const results = await Promise.all(
        terms.map((term) =>
          apiFetch<{ matches: MedicineMatch[] }>(
            `/api/medicines/match?q=${encodeURIComponent(term)}`
          )
        )
      );
      const meds = results
        .map((r) => r.matches[0]?.medicine)
        .filter((m): m is Medicine => Boolean(m));
      if (meds.length > 0) {
        goToResults(meds);
      }
    } finally {
      setLoadingPreset(false);
    }
  };

  const quickTerms = ['paracetamol', 'పారాసెటమాల్', 'Dolo 650', 'Asthalin', 'Lantus'];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* MAIN NEON GLASS STUDIO FRAME (matching sample 06 layout & #00E5FF -> #A855F7 stops) */}
      <div className="medfind-card p-5 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* LEFT MAIN COLUMN (8 cols) */}
          <div className="min-w-0 space-y-6 lg:col-span-8">
            {/* Top Step / Status Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center rounded-full border border-[#00E5FF]/60 bg-[#050814] px-3 py-1 text-xs font-bold tracking-wider text-[#00E5FF] shadow-[0_0_16px_rgba(0,229,255,0.28)]">
                  LIVE STOCK
                </span>
                <DemoDataBadge />
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">
                  {t('pilotBadge')}
                </span>
              </div>

              <span className="inline-flex items-center gap-2 rounded-full border border-[#A855F7]/45 bg-[#090B1C] px-3.5 py-1 text-xs font-semibold text-[#E9D5FF]">
                60 MEDS · 15 STORES · 24/7
              </span>
            </div>

            {/* Bold White + Gradient Title Block */}
            <div>
              <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-white sm:text-5xl sm:leading-[1.08]">
                {t('heroTitle').split(' ').slice(0, -2).join(' ')}{' '}
                <span className="mf-gradient-text">
                  {t('heroTitle').split(' ').slice(-2).join(' ')}
                </span>
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-[1.6] text-[#CBD5E1] sm:text-base">
                {t('heroSubtitle')}
              </p>
            </div>

            {/* Recessed Track + Glowing #00E5FF -> #A855F7 Bar Accent above Search Input */}
            <div className="hud-well space-y-4 rounded-[20px] p-4 sm:p-5">
              <div
                aria-hidden="true"
                className="flex items-center gap-3 rounded-full border border-[#38BDF8]/30 bg-[#040610] p-1.5"
              >
                <div className="neon-fill-bar flex h-6 w-3/4 min-w-0 items-center justify-between gap-2 rounded-full px-3 text-[11px] font-bold text-[#040610]">
                  <span className="truncate">VERIFIED CATALOG READY</span>
                  <span className="hidden shrink-0 sm:inline">00E5FF → A855F7</span>
                </div>
                <span className="shrink-0 pr-1 text-[11px] font-semibold text-[#94A3B8]">
                  2h TTL
                </span>
              </div>

              <MedicineSearchBar
                selectedMedicines={selectedMedicines}
                onChangeSelected={setSelectedMedicines}
                onSubmitSearch={(meds) => goToResults(meds)}
              />

              <p className="text-xs text-[#94A3B8]">{t('multiMedHint')}</p>

              {/* Quick Terms Selector Pills */}
              <div className="border-t border-[#38BDF8]/20 pt-3.5">
                <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#67E8F9]">
                  {t('quickExamplesHeading')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {quickTerms.map((term, idx) => {
                    const isActive = activeQuickIdx === idx;
                    return (
                      <button
                        key={term}
                        type="button"
                        disabled={loadingPreset}
                        onClick={() => handleQuickTerm(term, idx)}
                        className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-semibold transition-all duration-150 disabled:opacity-50 ${
                          isActive
                            ? 'hud-pill-pink text-white'
                            : 'hud-pill-glow text-[#E2E8F0] hover:border-[#00E5FF] hover:text-white'
                        }`}
                      >
                        + {term}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Two Glowing Option Cards (matching sample's Uniform/Progressive + Effects split panels) */}
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={loadingPreset}
                onClick={handleThreeMedPreset}
                className="hud-pill-glow flex min-h-[56px] min-w-0 items-center justify-between gap-2 rounded-[16px] px-4 py-3 text-left text-sm font-semibold text-white transition-all duration-150 hover:border-[#00E5FF] disabled:opacity-50"
              >
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <span className="hud-orb flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white">
                    <Layers className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 leading-snug">{t('multiMedPresetCta')}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#00E5FF]" aria-hidden="true" />
              </button>

              <Link
                to="/prescription"
                className="hud-pill-glow flex min-h-[56px] min-w-0 items-center justify-between gap-2 rounded-[16px] px-4 py-3 text-sm font-semibold text-white transition-all duration-150 hover:border-[#A855F7]"
              >
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <span className="hud-orb flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate">{t('navPrescription')}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#A855F7]" aria-hidden="true" />
              </Link>
            </div>

            {/* 3 Bottom Glass Feature Sub-Cards */}
            <section className="grid gap-4 sm:grid-cols-3">
              <Card padding="md" className="flex min-w-0 flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="hud-orb flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white">
                      2h
                    </span>
                    <Clock className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
                  </div>
                  <h2 className="mf-card-title mt-3">{t('feature1Title')}</h2>
                  <p className="mt-1.5 text-xs leading-[1.55] text-[#CBD5E1]">
                    {t('feature1Body')}
                  </p>
                </div>
                <div className="mt-3 border-t border-[#38BDF8]/20 pt-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleThreeMedPreset}
                    disabled={loadingPreset}
                    className="w-full"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
                    <span>{t('navResults')}</span>
                  </Button>
                </div>
              </Card>

              <Card padding="md" className="flex min-w-0 flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="hud-orb flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white">
                      Rx
                    </span>
                    <FileText className="h-4 w-4 text-[#A855F7]" aria-hidden="true" />
                  </div>
                  <h2 className="mf-card-title mt-3">{t('feature2Title')}</h2>
                  <p className="mt-1.5 text-xs leading-[1.55] text-[#CBD5E1]">
                    {t('feature2Body')}
                  </p>
                </div>
                <div className="mt-3 border-t border-[#38BDF8]/20 pt-3">
                  <Link
                    to="/prescription"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#67E8F9] hover:text-white"
                  >
                    <span>{t('navPrescription')}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </Card>

              <Card padding="md" className="flex min-w-0 flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="hud-orb flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white">
                      15
                    </span>
                    <ShieldCheck className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
                  </div>
                  <h2 className="mf-card-title mt-3">{t('feature3Title')}</h2>
                  <p className="mt-1.5 text-xs leading-[1.55] text-[#CBD5E1]">
                    {t('feature3Body')}
                  </p>
                </div>
                <div className="mt-3 border-t border-[#38BDF8]/20 pt-3">
                  <Link
                    to="/login"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#67E8F9] hover:text-white"
                  >
                    <span>{t('navLogin')}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            </section>
          </div>

          {/* RIGHT SIDE PANEL: Catalog Fill Swatches & Telemetry (matching sample's Fill/Stops inspector card!) */}
          <aside className="hud-well flex min-w-0 flex-col justify-between gap-4 rounded-[20px] p-5 lg:col-span-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#38BDF8]/20 pb-3">
                <span className="text-sm font-bold text-white">Catalog Telemetry</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#00E5FF]/40 bg-[#071128] text-[#00E5FF]">
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              {/* Sample-style gradient swatch strip */}
              <div className="rounded-[14px] border border-[#38BDF8]/25 bg-[#040610] p-3">
                <div className="neon-fill-bar h-7 w-full rounded-[10px]" />
                <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1.5 text-[#00E5FF]">
                    <span className="h-2.5 w-2.5 rounded-[3px] bg-[#00E5FF]" />
                    <span>0% · OTC</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#C084FC]">
                    <span className="h-2.5 w-2.5 rounded-[3px] bg-[#A855F7]" />
                    <span>100% · Rx</span>
                  </span>
                </div>
              </div>

              <MultiSegmentDonut
                centerValue="60"
                centerLabel="Medicines"
                segments={[
                  { label: 'OTC', value: 22, color: '#00E5FF' },
                  { label: 'Schedule H', value: 37, color: '#3B82F6' },
                  { label: 'Schedule H1', value: 1, color: '#A855F7' },
                ]}
              />

              {/* Legend rows modeled after sample's Stops rows */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-[10px] border border-[#38BDF8]/25 bg-[#040610] px-3 py-2">
                  <span className="inline-flex items-center gap-2 font-medium text-[#E2E8F0]">
                    <span className="h-3 w-3 rounded-[3px] bg-[#00E5FF]" />
                    <span>OTC Medicines</span>
                  </span>
                  <span className="font-bold text-[#67E8F9]">22 (37%)</span>
                </div>
                <div className="flex items-center justify-between rounded-[10px] border border-[#38BDF8]/25 bg-[#040610] px-3 py-2">
                  <span className="inline-flex items-center gap-2 font-medium text-[#E2E8F0]">
                    <span className="h-3 w-3 rounded-[3px] bg-[#3B82F6]" />
                    <span>Schedule H (Rx)</span>
                  </span>
                  <span className="font-bold text-[#93C5FD]">37 (62%)</span>
                </div>
                <div className="flex items-center justify-between rounded-[10px] border border-[#38BDF8]/25 bg-[#040610] px-3 py-2">
                  <span className="inline-flex items-center gap-2 font-medium text-[#E2E8F0]">
                    <span className="h-3 w-3 rounded-[3px] bg-[#A855F7]" />
                    <span>Schedule H1</span>
                  </span>
                  <span className="font-bold text-[#D8B4FE]">1 (2%)</span>
                </div>
              </div>

              <div className="border-t border-[#38BDF8]/20 pt-3">
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#67E8F9]">
                  Therapeutic Distribution
                </div>
                <MiniColumnChart
                  values={[14, 11, 10, 9, 8, 8]}
                  labels={['Cardiac', 'GI', 'Abx', 'Fever', 'Resp', 'Aid']}
                  ariaLabel="Demo therapeutic category chart"
                />
              </div>
            </div>

            <Link
              to="/results?meds=med-paracetamol-650,med-azithromycin-500,med-ors-who"
              className="hud-pill-pink flex min-h-[44px] items-center justify-between rounded-full px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:brightness-110"
            >
              <span>Hyderabad Demo · 15 Stores</span>
              <span className="rounded-full bg-[#040610]/70 px-2.5 py-0.5 text-[11px] font-bold text-[#00E5FF]">
                LIVE VIEW
              </span>
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
