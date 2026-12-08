import {
  Activity,
  BarChart3,
  Clock,
  Lock,
  Package,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { StatusBadge } from '../components/StatusBadge';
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
  PageHeader,
  useToast,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import type { Medicine, Pharmacy, ResolvedStock } from '../types';

interface InventoryRow {
  medicine: Medicine;
  raw_status: string;
  source: string;
  confirmed_at: string | null;
  updated_at: string | null;
  effective: ResolvedStock;
}

interface IncomingCheck {
  id: string;
  status: string;
  pharmacy_response: string | null;
  response_note: string | null;
  created_at: string;
  remaining_seconds: number;
  medicines: Array<{
    id: string;
    generic_name: string;
    form_strength: string;
    prescription_required: boolean;
  }>;
}

interface PharmacyDashboardData {
  is_demo: boolean;
  pharmacy: Pharmacy;
  inventory: InventoryRow[];
  incoming_requests: IncomingCheck[];
  analytics: {
    response_rate: number;
    avg_response_minutes: number;
    responded_count: number;
    timed_out_count: number;
    confirmed_items_count: number;
    stale_items_count: number;
    reliability_definition: string;
  };
}

export function PharmacyDashboardPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<PharmacyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invSearch, setInvSearch] = useState('');
  const [notesByCheck, setNotesByCheck] = useState<Record<string, string>>({});
  const [hoursState, setHoursState] = useState({
    open_time: '08:00',
    close_time: '22:00',
    is_24x7: false,
    temporarily_closed: false,
  });
  const [savingHours, setSavingHours] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiFetch<PharmacyDashboardData>('/api/pharmacy/dashboard');
      setData(res);
      setHoursState({
        open_time: res.pharmacy.open_time,
        close_time: res.pharmacy.close_time,
        is_24x7: res.pharmacy.is_24x7,
        temporarily_closed: res.pharmacy.temporarily_closed,
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load pharmacy dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'pharmacy' || user?.role === 'admin') {
      loadDashboard();
    } else {
      setLoading(false);
    }
  }, [user, loadDashboard]);

  useEffect(() => {
    if (!user || (user.role !== 'pharmacy' && user.role !== 'admin')) return;
    const es = new EventSource('/api/events');
    const refresh = () => loadDashboard();
    es.addEventListener('stock_check_created', refresh);
    es.addEventListener('stock_check_updated', refresh);
    es.addEventListener('inventory_updated', refresh);
    return () => es.close();
  }, [user, loadDashboard]);

  const filteredInventory = useMemo(() => {
    if (!data) return [];
    const q = invSearch.trim().toLowerCase();
    if (!q) return data.inventory;
    return data.inventory.filter(
      (row) =>
        row.medicine.generic_name.toLowerCase().includes(q) ||
        row.medicine.brand_names.some((b) => b.toLowerCase().includes(q)) ||
        row.medicine.telugu_name.includes(q)
    );
  }, [data, invSearch]);

  const inventoryBreakdown = useMemo(() => {
    if (!data) return [];
    let confirmed = 0;
    let likely = 0;
    let unverified = 0;
    let out = 0;
    for (const row of data.inventory) {
      if (row.effective.status === 'confirmed') confirmed++;
      else if (row.effective.status === 'likely') likely++;
      else if (row.effective.status === 'out_of_stock') out++;
      else unverified++;
    }
    return [
      { label: 'Confirmed', value: confirmed, color: '#22C55E' },
      { label: 'Likely', value: likely, color: '#3B82F6' },
      { label: 'Unverified / Expired', value: unverified, color: '#94A3B8' },
      { label: 'Out of stock', value: out, color: '#EF4444' },
    ];
  }, [data]);

  if (!user || (user.role !== 'pharmacy' && user.role !== 'admin')) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <EmptyState
          icon={<Lock className="h-5 w-5" aria-hidden="true" />}
          title="Pharmacy sign-in required"
          description="Sign in with a seeded Pharmacy demo account (e.g. pharmacy@medfind.demo) to manage inventory and answer live stock-check pings."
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

  const respondToCheck = async (
    checkId: string,
    response: 'available' | 'limited' | 'out_of_stock' | 'unable_to_respond'
  ) => {
    await apiFetch(`/api/pharmacy/stock-checks/${checkId}/respond`, {
      method: 'POST',
      body: JSON.stringify({
        response,
        note: notesByCheck[checkId] ?? '',
      }),
    });
    showToast(`Responded: ${response.replace(/_/g, ' ')}`, 'success');
    await loadDashboard();
  };

  const toggleInventory = async (
    medicineId: string,
    status: 'available' | 'limited' | 'out_of_stock'
  ) => {
    await apiFetch(`/api/pharmacy/inventory/${medicineId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    showToast('Inventory status updated.', 'success');
    await loadDashboard();
  };

  const saveHours = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingHours(true);
    try {
      await apiFetch('/api/pharmacy/hours', {
        method: 'PATCH',
        body: JSON.stringify(hoursState),
      });
      showToast('Business hours updated.', 'success');
      await loadDashboard();
    } finally {
      setSavingHours(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        title={t('pharmDashTitle')}
        subtitle={data ? `${data.pharmacy.name} · ${data.pharmacy.address}` : undefined}
        showDemoBadge
        actions={
          <Button variant="secondary" size="sm" onClick={loadDashboard}>
            <RefreshCw className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        }
      />

      {error && (
        <div className="rounded-[12px] border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {loading && !data ? (
        <DashboardSkeleton />
      ) : (
        data && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Sidebar */}
            <aside className="space-y-6 lg:col-span-4">
              <div className="space-y-6 lg:sticky lg:top-[84px]">
                <Card as="section" padding="md">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="mf-card-title flex items-center gap-2">
                      <BarChart3 className="h-5 w-5 text-[#00E5FF]" aria-hidden="true" />
                      <span>{t('pharmReliabilityTitle')}</span>
                    </h2>
                    <InfoTooltip
                      text={data.analytics.reliability_definition}
                      label={data.analytics.reliability_definition}
                    />
                  </div>

                  <div className="mt-4 rounded-[14px] border border-[#38BDF8]/30 bg-[#050814] p-3.5">
                    <DonutGauge
                      value={data.analytics.response_rate}
                      label={t('responseRateLabel')}
                      sublabel={`Avg ${data.analytics.avg_response_minutes} min · 30d demo`}
                      color="#00E5FF"
                      size={80}
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-[12px] border border-[#38BDF8]/25 bg-[#050814] p-3">
                      <div className="text-xs text-[#94A3B8]">Confirmed items</div>
                      <div className="mt-1 text-xl font-semibold text-[#4ADE80]">
                        {data.analytics.confirmed_items_count}
                      </div>
                    </div>
                    <div className="rounded-[12px] border border-[#38BDF8]/25 bg-[#050814] p-3">
                      <div className="text-xs text-[#94A3B8]">Expired (&gt;2h)</div>
                      <div className="mt-1 text-xl font-semibold text-[#CBD5E1]">
                        {data.analytics.stale_items_count}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-[#38BDF8]/20 pt-4">
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#67E8F9]">
                      Inventory Status Distribution
                    </h3>
                    <HorizontalBarChart
                      data={inventoryBreakdown}
                      ariaLabel="Inventory status breakdown across 60 catalog medicines"
                    />
                  </div>
                </Card>

                <Card as="section" padding="md">
                  <h2 className="mf-card-title flex items-center gap-2">
                    <Clock className="h-5 w-5 text-[#A855F7]" aria-hidden="true" />
                    <span>{t('pharmHoursTitle')}</span>
                  </h2>
                  <form onSubmit={saveHours} className="mt-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        id="open-time"
                        label="Open time"
                        type="time"
                        value={hoursState.open_time}
                        disabled={hoursState.is_24x7}
                        onChange={(e) =>
                          setHoursState((s) => ({ ...s, open_time: e.target.value }))
                        }
                      />
                      <Input
                        id="close-time"
                        label="Close time"
                        type="time"
                        value={hoursState.close_time}
                        disabled={hoursState.is_24x7}
                        onChange={(e) =>
                          setHoursState((s) => ({ ...s, close_time: e.target.value }))
                        }
                      />
                    </div>

                    <div className="space-y-2.5">
                      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#F8FAFC]">
                        <input
                          type="checkbox"
                          checked={hoursState.is_24x7}
                          onChange={(e) =>
                            setHoursState((s) => ({ ...s, is_24x7: e.target.checked }))
                          }
                          className="h-4 w-4 rounded border-[#00E5FF] accent-[#00E5FF]"
                        />
                        <span>Open 24/7</span>
                      </label>

                      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-white">
                        <input
                          type="checkbox"
                          checked={hoursState.temporarily_closed}
                          onChange={(e) =>
                            setHoursState((s) => ({
                              ...s,
                              temporarily_closed: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 rounded border-[#00E5FF] accent-[#00E5FF]"
                        />
                        <span>Temporarily closed</span>
                      </label>
                    </div>

                    <Button type="submit" variant="primary" loading={savingHours} className="w-full">
                      Save Hours &amp; Status
                    </Button>
                  </form>
                </Card>
              </div>
            </aside>

            {/* Main Workspace */}
            <div className="space-y-6 lg:col-span-8">
              <Card as="section" padding="md">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="mf-section-title flex items-center gap-2">
                    <Activity className="h-5 w-5 text-[#00E5FF]" aria-hidden="true" />
                    <span>{t('pharmIncomingQueue')}</span>
                  </h2>
                  <Badge tone="teal">{data.incoming_requests.length} requests</Badge>
                </div>

                {data.incoming_requests.length === 0 ? (
                  <p className="mt-3 text-sm text-[#CBD5E1]">No live stock-check pings yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {data.incoming_requests.map((reqItem) => {
                      const isActive = reqItem.status === 'sent' || reqItem.status === 'delivered';
                      return (
                        <div
                          key={reqItem.id}
                          className={`rounded-[12px] border p-4 transition-colors duration-150 ${
                            isActive
                              ? 'border-[#00E5FF] bg-[#09122B] shadow-[0_0_24px_rgba(0,229,255,0.22)]'
                              : 'border-[#38BDF8]/25 bg-[#050814]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-[#F8FAFC]">
                                  {reqItem.medicines
                                    .map((m) => `${m.generic_name} (${m.form_strength})`)
                                    .join(', ')}
                                </span>
                                <Badge tone={isActive ? 'teal' : 'neutral'} className="uppercase">
                                  {reqItem.status}
                                </Badge>
                              </div>
                              <p className="mt-1 text-xs text-[#94A3B8]">
                                Request <code>{reqItem.id}</code> · Received{' '}
                                {new Date(reqItem.created_at).toLocaleTimeString()}
                                {isActive && ` · ${reqItem.remaining_seconds}s left`}
                              </p>
                            </div>

                            {reqItem.pharmacy_response && (
                              <Badge tone="neutral">
                                Replied: {reqItem.pharmacy_response.replace(/_/g, ' ')}
                              </Badge>
                            )}
                          </div>

                          {isActive && (
                            <div className="mt-3 space-y-2.5">
                              <Input
                                type="text"
                                value={notesByCheck[reqItem.id] ?? ''}
                                onChange={(e) =>
                                  setNotesByCheck((prev) => ({
                                    ...prev,
                                    [reqItem.id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional counter note (e.g. 2 strips left at counter 2)"
                                aria-label="Counter response note"
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  variant="success"
                                  size="sm"
                                  onClick={() => respondToCheck(reqItem.id, 'available')}
                                >
                                  {t('pharmRespondAvailable')}
                                </Button>
                                <Button
                                  variant="softAmber"
                                  size="sm"
                                  onClick={() => respondToCheck(reqItem.id, 'limited')}
                                >
                                  {t('pharmRespondLimited')}
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  onClick={() => respondToCheck(reqItem.id, 'out_of_stock')}
                                >
                                  {t('pharmRespondOut')}
                                </Button>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => respondToCheck(reqItem.id, 'unable_to_respond')}
                                >
                                  {t('pharmRespondUnable')}
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card as="section" padding="md">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="mf-section-title flex items-center gap-2">
                    <Package className="h-5 w-5 text-[#A855F7]" aria-hidden="true" />
                    <span>{t('pharmInventoryTitle')}</span>
                  </h2>
                  <div className="w-full sm:w-72">
                    <Input
                      type="search"
                      value={invSearch}
                      onChange={(e) => setInvSearch(e.target.value)}
                      placeholder="Filter 60 medicines..."
                      aria-label="Filter inventory medicines"
                    />
                  </div>
                </div>

                {/* Mobile Cards */}
                <div className="mt-4 space-y-3 md:hidden">
                  {filteredInventory.slice(0, 30).map((row) => (
                    <div
                      key={row.medicine.id}
                      className="rounded-[12px] border border-[#38BDF8]/25 bg-[#050814] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#F8FAFC]">
                            {row.medicine.generic_name}
                          </div>
                          <div className="text-xs text-[#94A3B8]">
                            {row.medicine.form_strength} · {row.medicine.schedule_class}
                          </div>
                        </div>
                      </div>
                      <StatusBadge stock={row.effective} />
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <Button
                          size="sm"
                          variant="softGreen"
                          onClick={() => toggleInventory(row.medicine.id, 'available')}
                        >
                          In stock
                        </Button>
                        <Button
                          size="sm"
                          variant="softAmber"
                          onClick={() => toggleInventory(row.medicine.id, 'limited')}
                        >
                          Low
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => toggleInventory(row.medicine.id, 'out_of_stock')}
                        >
                          Out
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="mt-4 hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#38BDF8]/20 text-xs uppercase text-[#67E8F9]">
                      <tr>
                        <th className="py-2.5 pr-4">Medicine</th>
                        <th className="py-2.5 pr-4">Schedule</th>
                        <th className="py-2.5 pr-4">Current Status</th>
                        <th className="py-2.5 text-right">One-Tap Update</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#38BDF8]/15">
                      {filteredInventory.slice(0, 30).map((row) => (
                        <tr key={row.medicine.id}>
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-[#F8FAFC]">
                              {row.medicine.generic_name}
                            </div>
                            <div className="text-xs text-[#94A3B8]">
                              {row.medicine.form_strength} · {row.medicine.telugu_name}
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-xs text-[#CBD5E1] whitespace-nowrap">
                            {row.medicine.schedule_class}
                          </td>
                          <td className="py-3 pr-4">
                            <StatusBadge stock={row.effective} />
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex gap-1.5">
                              <Button
                                size="sm"
                                variant="softGreen"
                                onClick={() => toggleInventory(row.medicine.id, 'available')}
                                className="whitespace-nowrap"
                              >
                                In stock
                              </Button>
                              <Button
                                size="sm"
                                variant="softAmber"
                                onClick={() => toggleInventory(row.medicine.id, 'limited')}
                                className="whitespace-nowrap"
                              >
                                Low
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => toggleInventory(row.medicine.id, 'out_of_stock')}
                              >
                                Out
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          </div>
        )
      )}
    </div>
  );
}
