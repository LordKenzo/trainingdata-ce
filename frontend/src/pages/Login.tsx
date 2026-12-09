import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '../api/client';
import { authStore } from '../hooks/useAuth';
import { APP_VERSION } from '../version';

interface LoginResponse {
  token: string;
  expires_at: number;
  user: { id: string; name: string; email: string; role: string; is_first_login: boolean };
}

export default function Login() {
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const redirectTo = loc.state?.from ?? '/dashboard';
  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await apiFetch<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      authStore.set({
        token: result.token,
        expiresAt: result.expires_at,
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          role: result.user.role,
          isFirstLogin: result.user.is_first_login,
        },
      });
      if (result.user.is_first_login) {
        nav('/change-password', { replace: true });
      } else {
        nav(redirectTo, { replace: true });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell flex items-center justify-center p-6">
      <div className="auth-card">
        <div className="mb-6 flex flex-col items-center">
          <img src="/favicon.svg" alt="" className="auth-logo mb-3" />
          <h1 className="text-2xl font-display text-fg">TrainingData</h1>
          <p className="mt-1 text-sm text-fg-muted">{t('auth.login.subtitle')}</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">{t('auth.login.email')}</label>
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(null); }}
              disabled={busy}
              autoFocus
            />
          </div>
          <div>
            <label className="label">{t('auth.login.password')}</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(null); }}
              disabled={busy}
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-2xl border border-bad/30 bg-bad-bg p-3 text-sm text-bad">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          <button className="btn-primary w-full justify-center" disabled={busy}>
            {busy ? <><Loader2 className="animate-spin" size={16} /> {t('auth.login.submitting')}</> : t('auth.login.submit')}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-fg-muted">v{APP_VERSION}</p>
      </div>
    </div>
  );
}
