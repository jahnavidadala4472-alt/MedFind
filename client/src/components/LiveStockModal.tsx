import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Phone,
  Radio,
  Send,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { useLanguage } from '../i18n/LanguageContext';
import type { RankedPharmacyResult, StockCheckRequest } from '../types';
import { formatShortTime } from './StatusBadge';
import { Button, Modal } from './ui';

interface Props {
  target: RankedPharmacyResult | null;
  onClose: () => void;
  onInventoryUpdated: () => void;
}

export function LiveStockModal({ target, onClose, onInventoryUpdated }: Props) {
  const { t } = useLanguage();
  const [check, setCheck] = useState<StockCheckRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number>(60);

  useEffect(() => {
    if (!target) {
      setCheck(null);
      setError(null);
      return;
    }

    let active = true;
    const medicineIds = target.medicine_stocks.map((m) => m.medicine_id);

    apiFetch<StockCheckRequest>('/api/stock-checks', {
      method: 'POST',
      body: JSON.stringify({
        pharmacy_id: target.pharmacy.id,
        medicine_ids: medicineIds,
      }),
    })
      .then((created) => {
        if (!active) return;
        setCheck(created);
        setRemaining(created.remaining_seconds);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [target]);

  useEffect(() => {
    if (!check) return;
    if (check.status === 'responded' || check.status === 'timed_out') return;

    const es = new EventSource('/api/events');
    const handleUpdate = (ev: MessageEvent) => {
      try {
        const updated = JSON.parse(ev.data) as StockCheckRequest;
        if (updated.id === check.id) {
          setCheck(updated);
          if (updated.status === 'responded') {
            onInventoryUpdated();
          }
        }
      } catch {
        // ignore parse error
      }
    };
    es.addEventListener('stock_check_updated', handleUpdate);

    const poll = setInterval(() => {
      apiFetch<StockCheckRequest>(`/api/stock-checks/${check.id}`)
        .then((latest) => {
          setCheck(latest);
          setRemaining(latest.remaining_seconds);
          if (latest.status === 'responded') {
            onInventoryUpdated();
          }
        })
        .catch(() => {});
    }, 2000);

    const tick = setInterval(() => {
      setRemaining((r) => Math.max(0, r - 1));
    }, 1000);

    return () => {
      es.close();
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [check?.id, check?.status, onInventoryUpdated]);

  if (!target) return null;

  const rawPhone = target.pharmacy.phone_placeholder.replace(/\s*\(Demo\)/i, '').trim();

  const isDelivered =
    check?.status === 'delivered' ||
    check?.status === 'responded' ||
    check?.status === 'timed_out';
  const isResponded = check?.status === 'responded';
  const isTimedOut = check?.status === 'timed_out';

  const responseLabel = (() => {
    switch (check?.pharmacy_response) {
      case 'available':
        return t('liveCheckResponseAvailable');
      case 'limited':
        return t('liveCheckResponseLimited');
      case 'out_of_stock':
        return t('liveCheckResponseOut');
      case 'unable_to_respond':
        return t('liveCheckResponseUnable');
      default:
        return '';
    }
  })();

  const responseTone =
    check?.pharmacy_response === 'out_of_stock'
      ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]'
      : check?.pharmacy_response === 'limited'
      ? 'border-[#FCD34D] bg-[#FEF3C7] text-[#92400E]'
      : check?.pharmacy_response === 'unable_to_respond'
      ? 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]'
      : 'border-[#86EFAC] bg-[#F0FDF4] text-[#15803D]';

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={`${t('liveCheckTitle')} — ${target.pharmacy.name}`}
      subtitle={target.medicine_stocks.map((m) => m.generic_name).join(', ')}
      closeLabel={t('closeBtn')}
    >
      {error && (
        <div className="mt-4 rounded-[8px] border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {!check && !error && (
        <div className="mt-6 flex items-center gap-2 text-sm text-[#CBD5E1]">
          <Radio className="h-4 w-4 animate-pulse text-[#00E5FF]" />
          <span>{t('liveCheckSending')}</span>
        </div>
      )}

      {check && (
        <div className="mt-5 space-y-5">
          <ol className="space-y-4">
            <li className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#00E5FF]/50 bg-[#071128] text-[#00E5FF]">
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="mt-1 h-4 w-0.5 bg-[#38BDF8]/30" aria-hidden="true" />
              </div>
              <div className="pt-0.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <span>{t('liveCheckSent')}</span>
                  <span className="text-xs font-normal text-[#94A3B8]">
                    {formatShortTime(check.created_at)}
                  </span>
                </div>
              </div>
            </li>

            <li className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                    isDelivered
                      ? 'border-[#00E5FF]/50 bg-[#071128] text-[#00E5FF]'
                      : 'border-[#38BDF8]/25 bg-[#050814] text-[#64748B]'
                  }`}
                >
                  <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="mt-1 h-4 w-0.5 bg-[#38BDF8]/30" aria-hidden="true" />
              </div>
              <div className="pt-0.5">
                <div
                  className={`flex items-center gap-2 text-sm font-semibold ${
                    isDelivered ? 'text-white' : 'text-[#94A3B8]'
                  }`}
                >
                  <span>{t('liveCheckDelivered')}</span>
                  {check.delivered_at && (
                    <span className="text-xs font-normal text-[#94A3B8]">
                      {formatShortTime(check.delivered_at)}
                    </span>
                  )}
                </div>
              </div>
            </li>

            <li className="flex items-start gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                  isResponded
                    ? responseTone
                    : isTimedOut
                    ? 'border-[#FCD34D] bg-[#FEF3C7] text-[#92400E]'
                    : 'border-[#00E5FF]/50 bg-[#071128] text-[#00E5FF]'
                }`}
              >
                {isResponded ? (
                  check.pharmacy_response === 'out_of_stock' ? (
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                  ) : check.pharmacy_response === 'limited' ? (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : check.pharmacy_response === 'unable_to_respond' ? (
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  )
                ) : (
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                {isResponded ? (
                  <div className={`rounded-[10px] border p-3 ${responseTone}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                      <span>
                        {t('liveCheckResponded')}: {responseLabel}
                      </span>
                      <span className="text-xs font-normal">
                        {formatShortTime(check.responded_at)}
                      </span>
                    </div>
                    {check.response_note && (
                      <p className="mt-1 text-xs opacity-90">{check.response_note}</p>
                    )}
                  </div>
                ) : isTimedOut ? (
                  <div className="rounded-[10px] border border-[#FCD34D] bg-[#FFFBEB] p-3">
                    <p className="text-sm font-semibold text-[#92400E]">
                      {t('liveCheckTimedOut')} — {t('liveCheckNoResponseMsg')}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#00E5FF]/40 bg-[#050814] p-3 text-sm">
                    <span className="font-semibold text-[#67E8F9]">{t('liveCheckWaiting')}</span>
                    <span className="text-xs font-semibold text-white">
                      {t('liveCheckTimeRemaining')}: {remaining}s
                    </span>
                  </div>
                )}
              </div>
            </li>
          </ol>

          {!isResponded && !isTimedOut && (
            <p className="rounded-[12px] border border-[#38BDF8]/25 bg-[#050814] px-3 py-2 text-xs text-[#CBD5E1]">
              Request ID: <code className="font-semibold text-[#00E5FF]">{check.id}</code>. A
              pharmacist logged into the Pharmacy Portal can answer this live ping right now, and
              this dialog will update automatically.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#38BDF8]/20 pt-4">
            <a
              href={`tel:${rawPhone}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#080D20] px-4 py-2 text-sm font-semibold text-white shadow-[0_0_14px_rgba(0,229,255,0.12)] transition-colors duration-150 hover:border-[#00E5FF]"
            >
              <Phone className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
              <span>
                {t('callBtn')} ({target.pharmacy.phone_placeholder})
              </span>
            </a>

            <Button variant="primary" onClick={onClose}>
              {t('closeBtn')}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
