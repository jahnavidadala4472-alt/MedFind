import { Database } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export function DemoDataBadge({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 text-xs font-medium leading-[1.4] text-[#92400E] ${className}`}
      title="Seeded or simulated demonstration data"
    >
      <Database className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t('demoDataBadge')}</span>
    </span>
  );
}
