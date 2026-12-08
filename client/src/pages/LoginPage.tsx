import { AlertCircle, KeyRound, LogIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Badge, Button, Card, Input, PageHeader } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';

interface DemoAccount {
  email: string;
  password: string;
  name: string;
  role: 'user' | 'pharmacy' | 'admin';
  pharmacy_id: string | null;
}

export function LoginPage() {
  const { t } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    apiFetch<{ accounts: DemoAccount[] }>('/api/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.accounts))
      .catch(() => {});
  }, []);

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setLoading(true);
    setError(null);
    try {
      const loggedIn = await login(targetEmail, targetPassword);
      if (loggedIn.role === 'pharmacy') navigate('/pharmacy');
      else if (loggedIn.role === 'admin') navigate('/admin');
      else navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLogin(email, password);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <Card padding="lg" className="space-y-6">
        <PageHeader title={t('loginTitle')} subtitle={t('loginSubtitle')} showDemoBadge />

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[10px] border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 text-sm text-[#B91C1C]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="login-email"
            label={t('emailLabel')}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <Input
            id="login-password"
            label={t('passwordLabel')}
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
            <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('signInCta')}</span>
          </Button>
        </form>

        <div className="border-t border-[#38BDF8]/20 pt-5">
          <h2 className="mf-card-title flex items-center gap-1.5">
            <KeyRound className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
            <span>{t('demoAccountsTitle')}</span>
          </h2>
          <div className="mt-3 space-y-2">
            {demoAccounts.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.password);
                  performLogin(acc.email, acc.password);
                }}
                className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[14px] border border-[#38BDF8]/30 bg-[#050814] px-3.5 py-2.5 text-left text-sm transition-colors duration-150 hover:border-[#00E5FF] hover:bg-[#0B142E] disabled:opacity-50"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-white">{acc.name}</span>
                  <div className="truncate text-xs text-[#94A3B8]">
                    {acc.email} · Password:{' '}
                    <code className="font-semibold text-[#00E5FF]">{acc.password}</code>
                  </div>
                </div>
                <Badge tone="teal" className="uppercase">
                  {acc.role}
                </Badge>
              </button>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
