import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '../api/client';
import { authStore, useAuth } from '../hooks/useAuth';

interface ChangePasswordResponse {
  token: string;
  expires_at: number;
  user: { id: string; name: string; email: string; role: string; is_first_login: boolean };
}

export default function ChangePasswordPage() {
  const nav = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newEmail, setNewEmail] = useState(user?.email ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError(t('auth.change_password.err_mismatch'));
      return;
    }
    if (newPassword.length < 8) {
      setError(t('auth.change_password.err_too_short'));
      return;
    }

    setBusy(true);
    try {
      const result = await apiFetch<ChangePasswordResponse>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          new_email: newEmail !== user?.email ? newEmail : '',
        }),
      });
      authStore.set({
        token: result.token,
        expiresAt: result.expires_at,
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          role: result.user.role,
          isFirstLogin: false,
        },
      });
      nav('/admin', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell flex items-center justify-center">
      <div className="card w-full max-w-md p-8">
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-warn-bg text-warn flex items-center justify-center mb-3">
            <ShieldCheck size={28} />
          </div>
          <h1 className="text-xl font-display">{t('auth.change_password.title')}</h1>
          <p className="text-sm text-fg-muted mt-1 text-center">{t('auth.change_password.subtitle')}</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">{t('auth.change_password.email_label')}</label>
            <input
              className="input"
              type="email"
              value={newEmail}
              onChange={(e) => { setNewEmail(e.target.value); setError(null); }}
              disabled={busy}
            />
          </div>

          <div>
            <label className="label">{t('auth.change_password.current_label')}</label>
            <input
              className="input"
              type="password"
              value={currentPassword}
              onChange={(e) => { setCurrentPassword(e.target.value); setError(null); }}
              disabled={busy}
              autoFocus
            />
          </div>

          <div>
            <label className="label">
              {t('auth.change_password.new_label')}{' '}
              <span className="text-fg-muted font-normal">({t('auth.change_password.new_hint')})</span>
            </label>
            <input
              className="input"
              type="password"
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setError(null); }}
              disabled={busy}
            />
          </div>

          <div>
            <label className="label">{t('auth.change_password.confirm_label')}</label>
            <input
              className="input"
              type="password"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setError(null); }}
              disabled={busy}
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-bad bg-bad-bg border border-bad/30 rounded-lg p-3">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          <button className="btn-primary w-full justify-center" disabled={busy}>
            {busy
              ? <><Loader2 className="animate-spin" size={16} /> {t('auth.change_password.submitting')}</>
              : t('auth.change_password.submit')}
          </button>
        </form>
      </div>
    </div>
  );
}
