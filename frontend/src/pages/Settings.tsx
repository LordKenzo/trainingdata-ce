import { useRef, useState } from 'react';
import { Save, Upload, Trash2, KeyRound, Loader2, AlertTriangle, Globe, SunMoon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth, authStore } from '../hooks/useAuth';
import { useTrainerSettings } from '../hooks/useTrainerSettings';
import { apiFetch } from '../api/client';
import { setLang, type SupportedLang } from '../i18n';
import i18n from '../i18n';
import { useThemePreference, type ThemePreference } from '../theme';

export default function Settings() {
  const { t } = useTranslation();
  const [themePref, setThemePref] = useThemePreference();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useTrainerSettings();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(settings.phone ?? '');
  const [signature, setSignature] = useState(settings.signature ?? '');
  const [avatarUrl, setAvatarUrl] = useState(settings.avatarUrl ?? '');

  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdOk, setPwdOk] = useState(false);

  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profilePending, setProfilePending] = useState(false);
  const [pwdPending, setPwdPending] = useState(false);

  const onFile = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => setSettings({ ...settings, logoDataUrl: reader.result as string });
    reader.readAsDataURL(f);
  };

  const saveProfile = async () => {
    setProfilePending(true);
    setProfileStatus(null);
    try {
      const updated = await apiFetch<{ id: string; name: string; email: string; phone: string | null; avatar_url: string | null }>(
        '/api/me',
        { method: 'PATCH', body: JSON.stringify({ name, phone: phone || null, avatar_url: avatarUrl || null }) },
      );
      if (user) {
        authStore.set({
          token: localStorage.getItem('pt-auth-token') ?? '',
          expiresAt: JSON.parse(localStorage.getItem('pt-auth-user') ?? '{}').expiresAt ?? 0,
          user: { ...user, name: updated.name },
        });
      }
      setSettings({ ...settings, phone: updated.phone ?? '', signature, name: updated.name, avatarUrl: updated.avatar_url ?? '' });
      setProfileStatus(t('settings.profile_saved'));
    } catch (e) {
      setProfileStatus((e as Error).message);
    } finally {
      setProfilePending(false);
      setTimeout(() => setProfileStatus(null), 3000);
    }
  };

  const savePassword = async () => {
    setPwdError(null);
    setPwdOk(false);
    if (!pwd.current) { setPwdError(t('settings.err_current_required')); return; }
    if (pwd.next.length < 8) { setPwdError(t('settings.err_pw_too_short')); return; }
    if (pwd.next !== pwd.confirm) { setPwdError(t('settings.err_pw_mismatch')); return; }
    setPwdPending(true);
    try {
      await apiFetch('/api/me/password', {
        method: 'PATCH',
        body: JSON.stringify({ current_password: pwd.current, new_password: pwd.next }),
      });
      setPwd({ current: '', next: '', confirm: '' });
      setPwdOk(true);
    } catch (e) {
      setPwdError((e as Error).message);
    } finally {
      setPwdPending(false);
    }
  };

  const removeLogo = () => setSettings({ ...settings, logoDataUrl: undefined });

  return (
    <div className="p-4 pb-16 sm:p-8 sm:pb-16 max-w-3xl mx-auto">
      <h1 className="text-2xl font-display mb-6">{t('settings.title')}</h1>

      {/* Lingua */}
      <section className="card p-5 mb-6">
        <h2 className="font-semibold mb-1 flex items-center gap-2">
          <Globe size={18} /> {t('settings.language_title')}
        </h2>
        <p className="text-sm text-fg-muted mb-4">{t('settings.language_desc')}</p>
        <div className="flex gap-2">
          {(['it', 'en'] as SupportedLang[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLang(lang)}
              className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition ${
                i18n.language === lang
                  ? 'border-link bg-accent/15 text-fg'
                  : 'border-line bg-surface text-fg-muted hover:border-link/40 hover:bg-surface-2'
              }`}
            >
              {lang === 'it' ? '🇮🇹' : '🇬🇧'} {t(`lang.${lang}`)}
            </button>
          ))}
        </div>
      </section>

      {/* Aspetto (tema) */}
      <section className="card p-5 mb-6">
        <h2 className="font-semibold mb-1 flex items-center gap-2">
          <SunMoon size={18} /> {t('settings.theme_title')}
        </h2>
        <p className="text-sm text-fg-muted mb-4">{t('settings.theme_desc')}</p>
        <div className="flex flex-wrap gap-2">
          {(['system', 'light', 'dark'] as ThemePreference[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setThemePref(p)}
              aria-pressed={themePref === p}
              className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition ${
                themePref === p
                  ? 'border-link bg-accent/15 text-fg'
                  : 'border-line bg-surface text-fg-muted hover:border-link/40 hover:bg-surface-2'
              }`}
            >
              {t(`settings.theme_${p}`)}
            </button>
          ))}
        </div>
      </section>

      {/* Profilo */}
      <section className="card p-5 mb-6">
        <h2 className="font-semibold mb-4">{t('settings.profile_title')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">{t('settings.label_name')}</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('settings.label_email')}</label>
            <input
              type="email"
              className="input bg-surface-2 text-fg-muted cursor-not-allowed"
              value={user?.email ?? ''}
              readOnly
              title={t('settings.email_readonly')}
            />
          </div>
          <div>
            <label className="label">{t('settings.label_phone')}</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('settings.label_initials')}</label>
            <input
              className="input uppercase"
              maxLength={3}
              value={settings.logoInitials ?? ''}
              onChange={(e) => setSettings({ ...settings, logoInitials: e.target.value.toUpperCase() })}
            />
          </div>
          <div className="md:col-span-2">
            <label className="label">{t('settings.label_avatar')}</label>
            <input
              className="input"
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://esempio.com/foto.jpg"
            />
            <p className="text-xs text-fg-muted mt-1">{t('settings.avatar_hint')}</p>
          </div>
          <div className="md:col-span-2">
            <label className="label">{t('settings.label_signature')}</label>
            <input
              className="input"
              placeholder={user?.email ?? ''}
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
            />
            <p className="text-xs text-fg-muted mt-1">
              {t('settings.signature_hint', { email: user?.email ?? '' })}
            </p>
          </div>
        </div>

        {profileStatus && (
          <p className={`text-sm mt-3 ${profileStatus === t('settings.profile_saved') ? 'text-good' : 'text-bad'}`}>
            {profileStatus}
          </p>
        )}
        <div className="flex justify-end mt-5">
          <button onClick={saveProfile} className="btn-primary" disabled={profilePending}>
            {profilePending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {t('settings.save_profile')}
          </button>
        </div>
      </section>

      {/* Logo */}
      <section className="card p-5 mb-6">
        <h2 className="font-semibold mb-4">{t('settings.logo_title')}</h2>
        <p className="text-sm text-fg-muted mb-4">{t('settings.logo_desc')}</p>
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-xl bg-brand-600 text-white flex items-center justify-center overflow-hidden border border-line">
            {settings.logoDataUrl ? (
              <img src={settings.logoDataUrl} alt="Logo" className="w-full h-full object-contain" />
            ) : (
              <span className="text-2xl font-bold">{settings.logoInitials ?? 'PT'}</span>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }}
            />
            <button onClick={() => fileRef.current?.click()} className="btn-outline">
              <Upload size={16} /> {settings.logoDataUrl ? t('settings.logo_replace') : t('settings.logo_upload')}
            </button>
            {settings.logoDataUrl && (
              <button onClick={removeLogo} className="btn-ghost text-bad">
                <Trash2 size={16} /> {t('settings.logo_remove')}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Cambio password */}
      <section className="card p-5 mb-6">
        <h2 className="font-semibold mb-1">{t('settings.password_title')}</h2>
        <p className="text-xs text-fg-muted mb-4">{t('settings.password_desc')}</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="label">{t('settings.label_current_pw')}</label>
            <input
              type="password"
              className="input"
              autoComplete="off"
              value={pwd.current}
              onChange={(e) => setPwd({ ...pwd, current: e.target.value })}
            />
          </div>
          <div>
            <label className="label">{t('settings.label_new_pw')}</label>
            <input
              type="password"
              className="input"
              autoComplete="off"
              value={pwd.next}
              onChange={(e) => setPwd({ ...pwd, next: e.target.value })}
            />
          </div>
          <div>
            <label className="label">{t('settings.label_confirm_pw')}</label>
            <input
              type="password"
              className="input"
              autoComplete="off"
              value={pwd.confirm}
              onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
            />
          </div>
        </div>
        {pwdError && <p className="text-sm text-bad mt-3">{pwdError}</p>}
        {pwdOk && <p className="text-sm text-good mt-3">{t('settings.password_updated')}</p>}
        <div className="flex justify-end mt-5">
          <button onClick={savePassword} className="btn-primary" disabled={pwdPending}>
            {pwdPending ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
            {t('settings.update_password')}
          </button>
        </div>
      </section>

      {/* Elimina account */}
      <section className="card p-6 border-bad/30">
        <h2 className="font-semibold mb-1 flex items-center gap-2 text-bad">
          <AlertTriangle size={18} /> {t('settings.delete_account_title')}
        </h2>
        <p className="text-sm text-fg-muted mb-4">
          {t('settings.delete_account_desc_1')}<strong>{t('settings.bulk_irreversible')}</strong>{t('settings.delete_account_desc_2')}
        </p>
        <button
          type="button"
          onClick={async () => {
            const confirmText = t('settings.delete_account_confirm_text');
            const typed = prompt(t('settings.delete_account_prompt', { text: confirmText }));
            if (typed !== confirmText) return;
            const password = prompt(t('settings.delete_account_pw_prompt'));
            if (!password) return;
            try {
              await apiFetch('/api/trainer/account', {
                method: 'DELETE',
                body: JSON.stringify({ password, confirm: confirmText }),
              });
              alert(t('settings.delete_account_done'));
              logout();
              navigate('/', { replace: true });
            } catch (e) {
              alert(t('settings.delete_account_error') + (e as Error).message);
            }
          }}
          className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg inline-flex items-center gap-2"
        >
          <Trash2 size={16} /> {t('settings.delete_account_btn')}
        </button>
      </section>
    </div>
  );
}
