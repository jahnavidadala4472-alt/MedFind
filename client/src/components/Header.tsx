import {
  ArrowRight,
  Building2,
  FileText,
  Globe,
  History,
  Lock,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { DemoDataBadge } from './DemoDataBadge';
import { Badge } from './ui';

export function Header() {
  const { t, toggleLang } = useLanguage();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium leading-[1.45] whitespace-nowrap transition-colors duration-150 ${
      isActive
        ? 'border border-[#00E5FF]/55 bg-[#0A1432] text-white font-semibold shadow-[0_0_16px_rgba(0,229,255,0.22)]'
        : 'text-[#94A3B8] hover:text-white'
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-[44px] items-center gap-2 rounded-[12px] px-3 py-2 text-sm font-medium transition-colors duration-150 ${
      isActive
        ? 'border border-[#00E5FF]/45 bg-[#0B1536] text-white font-semibold'
        : 'text-[#CBD5E1] hover:bg-white/5 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#38BDF8]/25 bg-[#040610]/90 backdrop-blur-md text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-full focus:bg-[#00E5FF] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#040610]"
      >
        {t('skipToContent')}
      </a>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Left: Glowing Pill Badge + Wordmark matching sample top bar */}
        <Link to="/" className="flex min-h-[44px] items-center gap-2.5 text-white no-underline shrink-0">
          <span className="hud-orb flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold text-white">
            M
          </span>
          <span className="text-base font-bold uppercase tracking-[0.22em] text-white">
            {t('brandName')}
          </span>
        </Link>

        {/* Center: Clean minimal text navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navClass}>
            <span>{t('navSearch')}</span>
          </NavLink>
          <NavLink to="/prescription" className={navClass}>
            <span>{t('navPrescription')}</span>
          </NavLink>
          <NavLink to="/privacy" className={navClass}>
            <span>{t('navPrivacy')}</span>
          </NavLink>
          {user?.role === 'pharmacy' && (
            <NavLink to="/pharmacy" className={navClass}>
              <span>{t('navPharmacy')}</span>
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={navClass}>
              <span>{t('navAdmin')}</span>
            </NavLink>
          )}
        </nav>

        {/* Right: Demo tag, Language toggle, Sign in, White Pill CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden lg:inline-flex">
            <DemoDataBadge />
          </span>

          <button
            type="button"
            onClick={toggleLang}
            aria-label="Toggle language between English and Telugu"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#080D20] px-3.5 py-1.5 text-xs font-semibold text-[#E2E8F0] shadow-[0_0_12px_rgba(0,229,255,0.12)] transition-colors duration-150 hover:border-[#00E5FF] hover:text-white"
          >
            <Globe className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
            <span>{t('langToggleLabel')}</span>
          </button>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <span className="rounded-full border border-[#A855F7]/50 bg-[#120A2E] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#E9D5FF]">
                {user.role}
              </span>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0284C7] via-[#4F46E5] to-[#9333EA] border border-[#00E5FF]/50 px-4 py-1.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(0,229,255,0.28)] transition-all duration-150 hover:brightness-110"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('navLogout')}</span>
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('navLogin')}</span>
              </Link>
              <Link
                to="/results?meds=med-paracetamol-650,med-azithromycin-500,med-ors-who"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0284C7] via-[#4F46E5] to-[#9333EA] border border-[#00E5FF]/50 px-4.5 py-1.5 text-sm font-semibold text-white shadow-[0_0_22px_rgba(0,229,255,0.3)] transition-all duration-150 hover:brightness-110"
              >
                <span>{t('navResults')}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#38BDF8]/40 bg-[#080D20] text-white transition-colors duration-150 hover:border-[#00E5FF] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#38BDF8]/25 bg-[#050814] px-4 py-3 text-white md:hidden"
        >
          <div className="mb-2 flex items-center gap-2">
            <DemoDataBadge />
            <span className="text-xs text-[#94A3B8]">{t('demoHeaderNotice')}</span>
          </div>
          <div className="flex flex-col gap-1">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={mobileNavClass}>
              <Search className="h-4 w-4" aria-hidden="true" />
              {t('navSearch')}
            </NavLink>
            <NavLink
              to="/prescription"
              onClick={() => setMobileOpen(false)}
              className={mobileNavClass}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {t('navPrescription')}
            </NavLink>
            <NavLink
              to="/privacy"
              onClick={() => setMobileOpen(false)}
              className={mobileNavClass}
            >
              <History className="h-4 w-4" aria-hidden="true" />
              {t('navPrivacy')}
            </NavLink>
            <NavLink
              to="/pharmacy"
              onClick={() => setMobileOpen(false)}
              className={mobileNavClass}
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
              {t('navPharmacy')}
            </NavLink>
            <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={mobileNavClass}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {t('navAdmin')}
            </NavLink>
            {user ? (
              <div className="mt-2 flex items-center justify-between border-t border-[#38BDF8]/20 pt-2">
                <Badge tone="neutral" className="uppercase">
                  {user.role}
                </Badge>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                    navigate('/');
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0284C7] via-[#4F46E5] to-[#9333EA] px-4 py-2 text-xs font-semibold text-white"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('navLogout')}
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0284C7] via-[#4F46E5] to-[#9333EA] px-4 py-2 text-sm font-semibold text-white"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                {t('navLogin')}
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
