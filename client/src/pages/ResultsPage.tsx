import { AlertTriangle, List, Map as MapIcon, MapPin, RefreshCw, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { DemoDataBadge } from '../components/DemoDataBadge';
import { LiveStockModal } from '../components/LiveStockModal';
import { MedicineSearchBar } from '../components/MedicineSearchBar';
import { PharmacyCard } from '../components/PharmacyCard';
import { PharmacyMap } from '../components/PharmacyMap';
import { Button, Card, EmptyState, PharmacyCardSkeleton, Select } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import type { Medicine, PharmacySearchResponse, RankedPharmacyResult } from '../types';
import { saveSearchHistory } from './HomePage';

const AREA_PRESETS = [
  { id: 'central', label: 'Panjagutta / Banjara Hills', lat: 17.4239, lng: 78.4483 },
  { id: 'hitech', label: 'Madhapur / Hitech City', lat: 17.4486, lng: 78.3908 },
  { id: 'secbad', label: 'Secunderabad', lat: 17.4399, lng: 78.4983 },
  { id: 'dilsukh', label: 'Dilsukhnagar', lat: 17.3688, lng: 78.5247 },
];

export function ResultsPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const medIdsParam = searchParams.get('meds') ?? '';
  const medIds = useMemo(
    () => medIdsParam.split(',').map((s) => s.trim()).filter(Boolean),
    [medIdsParam]
  );

  const [selectedMedicines, setSelectedMedicines] = useState<Medicine[]>([]);
  const [areaId, setAreaId] = useState('central');
  const [customCenter, setCustomCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState<number>(8);
  const [openOnly, setOpenOnly] = useState<boolean>(false);
  const [only24x7, setOnly24x7] = useState<boolean>(false);
  const [fullMatchOnly, setFullMatchOnly] = useState<boolean>(false);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  const [data, setData] = useState<PharmacySearchResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string | null>(null);
  const [liveCheckTarget, setLiveCheckTarget] = useState<RankedPharmacyResult | null>(null);

  const activeCenter = useMemo(() => {
    if (customCenter) return customCenter;
    return AREA_PRESETS.find((a) => a.id === areaId) ?? AREA_PRESETS[0];
  }, [areaId, customCenter]);

  const runSearch = useCallback(async () => {
    if (medIds.length === 0) {
      setData(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<PharmacySearchResponse>('/api/pharmacies/search', {
        method: 'POST',
        body: JSON.stringify({
          medicine_ids: medIds,
          lat: activeCenter.lat,
          lng: activeCenter.lng,
          radius_km: radiusKm,
          open_only: openOnly,
          only_24x7: only24x7,
        }),
      });
      setData(res);
      setSelectedMedicines(res.requested_medicines);
      if (res.results.length > 0 && !selectedPharmacyId) {
        setSelectedPharmacyId(res.results[0].pharmacy.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pharmacy results');
    } finally {
      setLoading(false);
    }
  }, [medIds, activeCenter.lat, activeCenter.lng, radiusKm, openOnly, only24x7]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  useEffect(() => {
    if (medIds.length === 0) return;
    const es = new EventSource('/api/events');
    const onUpdate = () => {
      runSearch();
    };
    es.addEventListener('inventory_updated', onUpdate);
    es.addEventListener('pharmacy_hours_updated', onUpdate);
    return () => es.close();
  }, [medIds.length, runSearch]);

  const handleSearchUpdate = (meds: Medicine[]) => {
    if (meds.length === 0) return;
    saveSearchHistory(meds);
    setSearchParams({ meds: meds.map((m) => m.id).join(',') });
  };

  const handleUseBrowserLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setCustomCenter(null);
      }
    );
  };

  const visibleResults = useMemo(() => {
    if (!data) return [];
    if (fullMatchOnly && data.requested_medicines.length > 1) {
      return data.results.filter((r) => r.match_tier === 'full');
    }
    return data.results;
  }, [data, fullMatchOnly]);

  const resetFilters = () => {
    setRadiusKm(15);
    setOpenOnly(false);
    setOnly24x7(false);
    setFullMatchOnly(false);
  };

  if (medIds.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          icon={<Search className="h-5 w-5" aria-hidden="true" />}
          title="Select a medicine to view pharmacies"
          description="Search by generic, brand, salt, or Telugu name to compare confirmed availability nearby."
          action={
            <Button variant="primary" onClick={() => navigate('/')}>
              {t('navSearch')}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      {/* Sticky search & filter bar */}
      <Card padding="sm" className="sticky top-[74px] z-30 mb-5 space-y-3">
        <MedicineSearchBar
          compact
          selectedMedicines={selectedMedicines}
          onChangeSelected={setSelectedMedicines}
          onSubmitSearch={handleSearchUpdate}
        />

        <div className="flex flex-wrap items-center gap-2 border-t border-[#38BDF8]/20 pt-2.5 text-sm">
          <div className="flex items-center gap-1.5">
            <Select
              id="area-select"
              label={`${t('areaLabel')}:`}
              value={customCenter ? 'custom' : areaId}
              onChange={(e) => {
                setCustomCenter(null);
                setAreaId(e.target.value);
              }}
            >
              {AREA_PRESETS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
              {customCenter && <option value="custom">Current GPS location</option>}
            </Select>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleUseBrowserLocation}
              aria-label="Use my GPS location"
              title="Use my GPS location"
            >
              <MapPin className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
              <span className="hidden sm:inline">GPS</span>
            </Button>
          </div>

          <Select
            id="radius-select"
            label={`${t('radiusLabel')}:`}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
          >
            {[2, 3, 5, 8, 15, 25].map((km) => (
              <option key={km} value={km}>
                {km} km
              </option>
            ))}
          </Select>

          <button
            type="button"
            onClick={() => setOpenOnly((v) => !v)}
            aria-pressed={openOnly}
            className={`min-h-[44px] rounded-full border px-4 py-2 text-xs font-semibold transition-all duration-150 ${
              openOnly
                ? 'hud-pill-pink text-white'
                : 'border-[#38BDF8]/35 bg-[#050814] text-[#CBD5E1] hover:border-[#00E5FF] hover:text-white'
            }`}
          >
            {t('filterOpenOnly')}
          </button>

          <button
            type="button"
            onClick={() => setOnly24x7((v) => !v)}
            aria-pressed={only24x7}
            className={`min-h-[44px] rounded-full border px-4 py-2 text-xs font-semibold transition-all duration-150 ${
              only24x7
                ? 'hud-pill-pink text-white'
                : 'border-[#38BDF8]/35 bg-[#050814] text-[#CBD5E1] hover:border-[#00E5FF] hover:text-white'
            }`}
          >
            {t('filter24x7Only')}
          </button>

          {data && data.requested_medicines.length > 1 && (
            <button
              type="button"
              onClick={() => setFullMatchOnly((v) => !v)}
              aria-pressed={fullMatchOnly}
              className={`min-h-[44px] rounded-full border px-4 py-2 text-xs font-semibold transition-all duration-150 ${
                fullMatchOnly
                  ? 'hud-pill-pink text-white'
                  : 'border-[#38BDF8]/35 bg-[#050814] text-[#CBD5E1] hover:border-[#00E5FF] hover:text-white'
              }`}
            >
              {fullMatchOnly ? t('filterFullOnly') : t('filterAll')}
            </button>
          )}

          <div className="ml-auto flex items-center gap-2">
            <DemoDataBadge />
            <Button
              variant="secondary"
              size="sm"
              onClick={runSearch}
              aria-label="Refresh results"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Mobile list/map switcher */}
      <div className="mb-4 flex items-center justify-between gap-2 lg:hidden">
        <p className="text-sm font-medium text-[#CBD5E1]">
          <strong className="text-white">{visibleResults.length}</strong> {t('resultsCountLabel')}
        </p>
        <div className="inline-flex rounded-full border border-[#38BDF8]/35 bg-[#050814] p-1">
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-150 ${
              mobileView === 'list' ? 'hud-pill-pink text-white' : 'text-[#CBD5E1]'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('viewList')}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('map')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-150 ${
              mobileView === 'map' ? 'hud-pill-pink text-white' : 'text-[#CBD5E1]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('viewMap')}</span>
          </button>
        </div>
      </div>

      {/* Smart Fallback Notice */}
      {data?.fallback_applied && data.fallback_reason && (
        <div
          role="status"
          className="mb-4 flex items-start gap-3 rounded-[12px] border border-[#FCD34D] bg-[#FFFBEB] p-4 text-sm text-[#92400E]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t('fallbackBannerTitle')}</p>
            <p className="mt-0.5">{data.fallback_reason}</p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-[12px] border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]"
        >
          {error}
        </div>
      )}

      {/* 12-column split view */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-label="Ranked pharmacy results"
          className={`space-y-4 lg:col-span-7 ${
            mobileView === 'map' ? 'hidden lg:block' : 'block'
          }`}
        >
          {loading && !data ? (
            <>
              <PharmacyCardSkeleton />
              <PharmacyCardSkeleton />
              <PharmacyCardSkeleton />
            </>
          ) : visibleResults.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" aria-hidden="true" />}
              title={t('emptyResultsTitle')}
              description={t('emptyResultsBody')}
              action={
                <Button variant="primary" onClick={resetFilters}>
                  {t('resetFiltersBtn')}
                </Button>
              }
            />
          ) : (
            visibleResults.map((item, index) => (
              <PharmacyCard
                key={item.pharmacy.id}
                result={item}
                rankIndex={index}
                selected={item.pharmacy.id === selectedPharmacyId}
                onSelect={() => setSelectedPharmacyId(item.pharmacy.id)}
                onCheckLiveStock={(target) => setLiveCheckTarget(target)}
              />
            ))
          )}
        </section>

        <aside
          aria-label="Pharmacy locations map"
          className={`lg:col-span-5 ${mobileView === 'list' ? 'hidden lg:block' : 'block'}`}
        >
          <div className="lg:sticky lg:top-[216px]">
            <PharmacyMap
              center={data?.center ?? activeCenter}
              results={visibleResults}
              selectedPharmacyId={selectedPharmacyId}
              onSelectPharmacy={(id) => setSelectedPharmacyId(id)}
              visible={mobileView === 'map' || true}
            />
          </div>
        </aside>
      </div>

      <LiveStockModal
        target={liveCheckTarget}
        onClose={() => setLiveCheckTarget(null)}
        onInventoryUpdated={runSearch}
      />
    </div>
  );
}
