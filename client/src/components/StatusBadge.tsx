import { AlertTriangle, CheckCircle2, HelpCircle, Info, XCircle } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { ResolvedStock } from '../types';

export function formatShortTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function StatusBadge({ stock }: { stock: ResolvedStock }) {
  const { t } = useLanguage();

  if (stock.status === 'confirmed') {
    const timeStr = formatShortTime(stock.confirmed_at);
    return (
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#86EFAC] bg-[#F0FDF4] px-2.5 py-0.5 text-xs font-semibold leading-[1.45] text-[#15803D]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
          <span>
            {t('statusConfirmed')}
            {timeStr ? ` (${t('statusConfirmedAt')} ${timeStr})` : ''}
          </span>
        </span>
        {stock.is_limited && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#FCD34D] bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold leading-[1.45] text-[#92400E]">
            <AlertTriangle className="h-3 w-3 shrink-0 text-[#B45309]" aria-hidden="true" />
            <span>{t('statusLimitedNote')}</span>
          </span>
        )}
      </div>
    );
  }

  if (stock.status === 'likely') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#93C5FD] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold leading-[1.45] text-[#1D4ED8]">
        <Info className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
        <span>{t('statusLikely')}</span>
      </span>
    );
  }

  if (stock.status === 'out_of_stock') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-semibold leading-[1.45] text-[#B91C1C]">
        <XCircle className="h-3.5 w-3.5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
        <span>{t('statusOutOfStock')}</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-2.5 py-0.5 text-xs font-semibold leading-[1.45] text-[#64748B]"
      title={stock.expired ? t('statusExpiredNote') : undefined}
    >
      <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
      <span>
        {t('statusUnverified')}
        {stock.expired ? ` · ${t('statusExpiredNote')}` : ''}
      </span>
    </span>
  );
}
