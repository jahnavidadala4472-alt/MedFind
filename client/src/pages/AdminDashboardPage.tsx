import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  MessageSquareWarning,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { InfoTooltip } from '../components/Tooltip';
import {
  Badge,
  Button,
  Card,
  DashboardSkeleton,
  DonutGauge,
  EmptyState,
  HorizontalBarChart,
  Input,
  MiniColumnChart,
  MultiSegmentDonut,
  PageHeader,
  Select,
  useToast,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import type { Medicine, Pharmacy } from '../types';

interface AdminOverview {
  is_demo: boolean;
  kpis: {
    avg_search_to_result_ms: number;
    avg_live_check_response_minutes: number;
    pct_searches_with_confirmed: number;
    pharmacy_response_rate_pct: number;
    stale_stock_rate_pct: number;
    multi_medicine_full_match_rate_pct: number;
    total_searches: number;
    total_live_checks: number;
  };
  pharmacies: Pharmacy[];
  stale_listings: Array<{
    inventory_id: string;
    pharmacy_id: string;
    pharmacy_name: string;
    medicine_id: string;
    medicine_name: string;
    last_confirmed_at: string;
    hours_old: number;
  }>;
  total_stale_count: number;
  feedback_reports: Array<{
    id: string;
    pharmacy_name: string | null;
    medicine_name: string | null;
    report_type: string;
    message: string;
    status: 'open' | 'resolved';
    created_at: string;
  }>;
  medicines: Medicine[];
}

export function AdminDashboardPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [scheduleFilter, setScheduleFilter] = useState('ALL');
  const [medFilter, setMedFilter] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiFetch<AdminOverview>('/api/admin/overview');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadOverview();
    } else {
      setLoading(false);
    }
  }, [user, loadOverview]);

  const filteredMeds = useMemo(() => {
    if (!data) return [];
    return data.medicines.filter((m) => {
      if (scheduleFilter !== 'ALL' && m.schedule_class !== scheduleFilter) return false;
      if (
        medFilter.trim() &&
        !m.generic_name.toLowerCase().includes(medFilter.toLowerCase()) &&
        !m.telugu_name.includes(medFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [data, scheduleFilter, medFilter]);

  const analyticsCharts = useMemo(() => {
    if (!data) return null;

    const verifiedCount = data.pharmacies.filter((p) => p.verified_status === 'verified').length;
    const pendingCount = data.pharmacies.filter((p) => p.verified_status === 'pending').length;
    const rejectedCount = data.pharmacies.filter((p) => p.verified_status === 'rejected').length;

    const otcCount = data.medicines.filter((m) => m.schedule_class === 'OTC').length;
    const schedHCount = data.medicines.filter((m) => m.schedule_class === 'Schedule H').length;
    const schedH1Count = data.medicines.filter((m) => m.schedule_class === 'Schedule H1').length;

    const categoryMap = new Map<string, number>();
    for (const m of data.medicines) {
      const shortCat = m.category.split('&')[0].trim();
      categoryMap.set(shortCat, (categoryMap.get(shortCat) ?? 0) + 1);
    }
    const topCategories = Array.from(categoryMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      verificationBars: [
        { label: 'Verified Pharmacies', value: verifiedCount, color: '#22C55E' },
        { label: 'Pending Review', value: pendingCount, color: '#F59E0B' },
        { label: 'Rejected', value: rejectedCount, color: '#EF4444' },
      ],
      scheduleSegments: [
        { label: 'OTC', value: otcCount, color: '#00E5FF' },
        { label: 'Schedule H', value: schedHCount, color: '#3B82F6' },
        { label: 'Schedule H1', value: schedH1Count, color: '#A855F7' },
      ],
      scheduleBars: [
        { label: 'OTC (No Rx required)', value: otcCount, color: '#00E5FF' },
        { label: 'Schedule H (Rx review)', value: schedHCount, color: '#3B82F6' },
        { label: 'Schedule H1 (Strict Rx)', value: schedH1Count, color: '#A855F7' },
      ],
      topCategoryValues: topCategories.map((c) => c[1]),
      topCategoryLabels: topCategories.map((c) => c[0].slice(0, 8)),
    };
  }, [data]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <EmptyState
          icon={<Lock className="h-5 w-5" aria-hidden="true" />}
          title="Admin sign-in required"
          description="Sign in with admin@medfind.demo to view pilot KPIs, pharmacy verification, stock freshness, and feedback reports."
          action={
            <Link
              to="/login"
              className="inline-flex min-h-[40px] items-center justify-center rounded-[10px] border border-[#60A5FA] bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white"
            >
              {t('navLogin')}
            </Link>
          }
        />
      </div>
    );
  }

  const verifyPharmacy = async (id: string, verified_status: 'verified' | 'rejected') => {
    await apiFetch(`/api/admin/pharmacies/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verified_status }),
    });
    showToast(`Pharmacy marked as ${verified_status}.`, 'success');
    await loadOverview();
  };

  const markUnverified = async (inventoryId: string) => {
    await apiFetch(`/api/admin/inventory/${inventoryId}/mark-unverified`, { method: 'POST' });
    showToast('Stale listing reset to Unverified.', 'info');
    await loadOverview();
  };

  const resolveFeedback = async (id: string, status: 'open' | 'resolved') => {
    await apiFetch(`/api/admin/feedback/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    showToast(`Feedback marked ${status}.`, 'success');
    await loadOverview();
  };

  const kpiCards = data
    ? [
        {
          label: 'Search-to-result time',
          value: `${data.kpis.avg_search_to_result_ms} ms`,
          color: 'text-[#00E5FF]',
          tip: 'Mean server ranking & lookup duration across logged search queries.',
        },
        {
          label: 'Live-check response time',
          value: `${data.kpis.avg_live_check_response_minutes} min`,
          color: 'text-[#F8FAFC]',
          tip: 'Mean elapsed time from live stock-check ping creation to pharmacy reply.',
        },
        {
          label: 'Searches w/ confirmed',
          value: `${data.kpis.pct_searches_with_confirmed}%`,
          color: 'text-[#4ADE80]',
          tip: 'Share of searches returning at least one non-expired Confirmed pharmacy result.',
        },
        {
          label: 'Pharmacy response rate',
          value: `${data.kpis.pharmacy_response_rate_pct}%`,
          color: 'text-[#60A5FA]',
          tip: 'Average % of live-check requests answered within 10 minutes across verified pharmacies (Demo data).',
        },
        {
          label: 'Stale-stock rate (>2h)',
          value: `${data.kpis.stale_stock_rate_pct}%`,
          color: 'text-[#FBBF24]',
          tip: 'Percentage of confirmed inventory records older than the 2-hour freshness window.',
        },
        {
          label: 'Multi-med full-match',
          value: `${data.kpis.multi_medicine_full_match_rate_pct}%`,
          color: 'text-[#F472B6]',
          tip: 'Share of multi-medicine searches (2+ items) that find at least one Full Match pharmacy.',
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader title={t('adminDashTitle')} showDemoBadge />

      {loading && !data ? (
        <DashboardSkeleton />
      ) : (
        data && (
          <>
            {/* Pilot KPIs */}
            <Card as="section" padding="md">
              <h2 className="mf-section-title flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-[#00E5FF]" aria-hidden="true" />
                <span>{t('adminKpisTitle')}</span>
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {kpiCards.map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-[12px] border border-[#38BDF8]/30 bg-[#050814] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-xs font-medium text-[#CBD5E1]">{kpi.label}</span>
                      <InfoTooltip text={kpi.tip} label={kpi.tip} />
                    </div>
                    <div className={`mt-1.5 text-xl font-bold ${kpi.color}`}>{kpi.value}</div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Pilot Analytics Charts */}
            {analyticsCharts && (
              <div className="grid gap-6 lg:grid-cols-2">
                <Card as="section" padding="md">
                  <h2 className="mf-section-title">Pilot Health &amp; Verification Overview</h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-[12px] border border-[#38BDF8]/30 bg-[#050814] p-3.5">
                      <DonutGauge
                        value={data.kpis.pharmacy_response_rate_pct}
                        label="Avg Pharmacy Reply Rate"
                        sublabel={`${data.kpis.total_live_checks} live pings logged`}
                        color="#00E5FF"
                      />
                    </div>
                    <div className="rounded-[12px] border border-[#38BDF8]/30 bg-[#050814] p-3.5">
                      <DonutGauge
                        value={100 - data.kpis.stale_stock_rate_pct}
                        label="Fresh Stock Ratio"
                        sublabel={`${data.total_stale_count} stale (>2h) listings`}
                        color="#4ADE80"
                      />
                    </div>
                  </div>
                  <div className="mt-4 border-t border-[#38BDF8]/20 pt-4">
                    <HorizontalBarChart
                      data={analyticsCharts.verificationBars}
                      ariaLabel="Pharmacy verification status counts"
                    />
                  </div>
                </Card>

                <Card as="section" padding="md">
                  <h2 className="mf-section-title">Catalog Schedule &amp; Category Mix</h2>
                  <div className="mt-4 grid items-center gap-4 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <MultiSegmentDonut
                        segments={analyticsCharts.scheduleSegments}
                        centerValue={`${data.medicines.length}`}
                        centerLabel="Medicines"
                        size={122}
                      />
                    </div>
                    <div className="sm:col-span-7">
                      <HorizontalBarChart
                        data={analyticsCharts.scheduleBars}
                        ariaLabel="Medicine catalog breakdown by regulatory schedule"
                      />
                    </div>
                  </div>
                  <div className="mt-5 border-t border-[#38BDF8]/20 pt-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[#67E8F9]">
                      Top Therapeutic Categories (60 Medicines)
                    </h3>
                    <MiniColumnChart
                      values={analyticsCharts.topCategoryValues}
                      labels={analyticsCharts.topCategoryLabels}
                      ariaLabel="Top medicine categories bar chart"
                      barColor="#00E5FF"
                    />
                  </div>
                </Card>
              </div>
            )}

            {/* Pharmacy Verification Queue */}
            <Card as="section" padding="md">
              <h2 className="mf-section-title flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-[#00E5FF]" aria-hidden="true" />
                <span>{t('adminVerificationTitle')}</span>
              </h2>

              <div className="mt-4 space-y-3 md:hidden">
                {data.pharmacies.map((ph) => (
                  <div
                    key={ph.id}
                    className="rounded-[12px] border border-[#38BDF8]/25 bg-[#050814] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#F8FAFC]">{ph.name}</div>
                        <div className="text-xs text-[#94A3B8]">{ph.area}</div>
                      </div>
                      <Badge
                        tone={
                          ph.verified_status === 'verified'
                            ? 'green'
                            : ph.verified_status === 'pending'
                            ? 'amber'
                            : 'red'
                        }
                      >
                        {ph.verified_status}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ph.verified_status !== 'verified' && (
                        <Button
                          variant="success"
                          size="sm"
                          onClick={() => verifyPharmacy(ph.id, 'verified')}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Approve</span>
                        </Button>
                      )}
                      {ph.verified_status !== 'rejected' && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => verifyPharmacy(ph.id, 'rejected')}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reject</span>
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#38BDF8]/20 text-xs uppercase text-[#67E8F9]">
                    <tr>
                      <th className="py-2.5 pr-4">Pharmacy</th>
                      <th className="py-2.5 pr-4">Area</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#38BDF8]/15">
                    {data.pharmacies.map((ph) => (
                      <tr key={ph.id}>
                        <td className="py-3 pr-4 font-semibold text-[#F8FAFC]">{ph.name}</td>
                        <td className="py-3 pr-4 text-[#CBD5E1]">{ph.area}</td>
                        <td className="py-3 pr-4">
                          <Badge
                            tone={
                              ph.verified_status === 'verified'
                                ? 'green'
                                : ph.verified_status === 'pending'
                                ? 'amber'
                                : 'red'
                            }
                          >
                            {ph.verified_status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            {ph.verified_status !== 'verified' && (
                              <Button
                                variant="success"
                                size="sm"
                                onClick={() => verifyPharmacy(ph.id, 'verified')}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Approve</span>
                              </Button>
                            )}
                            {ph.verified_status !== 'rejected' && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => verifyPharmacy(ph.id, 'rejected')}
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reject</span>
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Stale Stock + Feedback */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card as="section" padding="md">
                <h2 className="mf-section-title flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-[#FBBF24]" aria-hidden="true" />
                  <span>
                    {t('adminStaleTitle')} ({data.total_stale_count})
                  </span>
                </h2>
                <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                  {data.stale_listings.slice(0, 15).map((item) => (
                    <div
                      key={item.inventory_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#38BDF8]/25 bg-[#050814] p-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#F8FAFC]">
                          {item.medicine_name} @ {item.pharmacy_name}
                        </div>
                        <div className="text-xs text-[#94A3B8]">
                          Confirmed {item.hours_old}h ago (auto-displayed as Unverified)
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => markUnverified(item.inventory_id)}
                      >
                        Reset to Unverified
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>

              <Card as="section" padding="md">
                <h2 className="mf-section-title flex items-center gap-2">
                  <MessageSquareWarning className="h-5 w-5 text-[#A855F7]" aria-hidden="true" />
                  <span>{t('adminFeedbackTitle')}</span>
                </h2>
                <div className="mt-4 space-y-2.5">
                  {data.feedback_reports.map((fb) => (
                    <div
                      key={fb.id}
                      className="rounded-[12px] border border-[#38BDF8]/25 bg-[#050814] p-3.5 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#F8FAFC]">
                          {fb.pharmacy_name ?? 'General'} · {fb.report_type}
                        </span>
                        <Button
                          variant={fb.status === 'open' ? 'primary' : 'softGreen'}
                          size="sm"
                          onClick={() =>
                            resolveFeedback(fb.id, fb.status === 'open' ? 'resolved' : 'open')
                          }
                        >
                          {fb.status === 'open' ? 'Mark resolved' : 'Resolved'}
                        </Button>
                      </div>
                      <p className="mt-1.5 text-xs text-[#CBD5E1]">{fb.message}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {/* Medicine Master & Schedule Data */}
            <Card as="section" padding="md">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="mf-section-title flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-[#00E5FF]" aria-hidden="true" />
                  <span>
                    {t('adminCatalogTitle')} ({filteredMeds.length})
                  </span>
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={scheduleFilter}
                    onChange={(e) => setScheduleFilter(e.target.value)}
                    aria-label="Filter by schedule class"
                  >
                    <option value="ALL">All Schedules</option>
                    <option value="OTC">OTC</option>
                    <option value="Schedule H">Schedule H</option>
                    <option value="Schedule H1">Schedule H1</option>
                  </Select>
                  <div className="w-48">
                    <Input
                      type="search"
                      value={medFilter}
                      onChange={(e) => setMedFilter(e.target.value)}
                      placeholder="Filter catalog..."
                      aria-label="Filter medicine master catalog"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto md:hidden">
                {filteredMeds.map((med) => (
                  <div
                    key={med.id}
                    className="rounded-[12px] border border-[#38BDF8]/25 bg-[#050814] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F8FAFC]">
                        {med.generic_name} ({med.form_strength})
                      </span>
                      <Badge tone={med.prescription_required ? 'amber' : 'green'}>
                        {med.schedule_class}
                      </Badge>
                    </div>
                    <div className="text-[#CBD5E1]">{med.telugu_name}</div>
                    <div className="text-[#94A3B8]">Brands: {med.brand_names.join(', ')}</div>
                  </div>
                ))}
              </div>

              <div className="mt-4 hidden max-h-96 overflow-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#38BDF8]/20 text-xs uppercase text-[#67E8F9]">
                    <tr>
                      <th className="py-2.5 pr-4">Generic &amp; Strength</th>
                      <th className="py-2.5 pr-4">Telugu Name</th>
                      <th className="py-2.5 pr-4">Brands</th>
                      <th className="py-2.5 pr-4">Schedule</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#38BDF8]/15">
                    {filteredMeds.map((med) => (
                      <tr key={med.id}>
                        <td className="py-2.5 pr-4 font-semibold text-[#F8FAFC]">
                          {med.generic_name} ({med.form_strength})
                        </td>
                        <td className="py-2.5 pr-4 text-[#CBD5E1]">{med.telugu_name}</td>
                        <td className="py-2.5 pr-4 text-[#94A3B8]">
                          {med.brand_names.join(', ')}
                        </td>
                        <td className="py-2.5 pr-4">
                          <Badge tone={med.prescription_required ? 'amber' : 'green'}>
                            {med.schedule_class}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )
      )}
    </div>
  );
}
