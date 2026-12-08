import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export function SafetyBanner() {
  const { t } = useLanguage();
  return (
    <footer
      aria-label="Medical safety disclaimer"
      className="border-t border-[#38BDF8]/25 bg-[#050814]/95 py-4 text-sm text-[#CBD5E1]"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-2.5 px-4 sm:px-6 lg:px-8">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#00E5FF]" aria-hidden="true" />
        <p className="leading-[1.5]">{t('safetyBanner')}</p>
      </div>
    </footer>
  );
}
