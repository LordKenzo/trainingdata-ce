import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users, Dumbbell, TrendingUp, Plus,
  CalendarDays, AlertCircle, Loader2, Search, Sun, Moon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDashboardSummary, useClients, type DashboardSummary } from '../api/queries';
import { useAuth } from '../hooks/useAuth';
import { setThemePreference, useResolvedTheme } from '../theme';

export default function DashboardPage() {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === 'en' ? 'en-GB' : 'it-IT';

  const summaryQ = useDashboardSummary();

  return (
    <div className="page-shell">
      <DashboardHero dateLocale={dateLocale} />

      {summaryQ.isLoading && <LoadingBanner />}
      {summaryQ.isError && <ErrorBanner message={t('dashboard.err_loading')} />}

      {summaryQ.data && (
        <>
          <KPIGrid kpi={summaryQ.data.kpi} />
        </>
      )}

    </div>
  );
}

// ---------- HERO ----------
/** Saluto e riepilogo della giornata su superficie scura, con le azioni rapide. */
function DashboardHero({ dateLocale }: { dateLocale: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const theme = useResolvedTheme();
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 13 ? 'greeting_morning' : hour < 18 ? 'greeting_afternoon' : 'greeting_evening';
  const firstName = (user?.name ?? '').trim().split(/\s+/)[0] ?? '';

  return (
    <header className="relative z-10 rounded-[24px] bg-ink p-6 text-on-ink ring-1 ring-accent/15 sm:p-8">
      {/* Alone ritagliato a parte: la card non taglia la tendina della ricerca */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]">
        <div className="absolute -top-24 -right-16 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
      </div>
      <div className="relative flex items-center gap-3">
        <div className="eyebrow flex items-center gap-2 text-accent">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          {t('dashboard.title')} · {now.toLocaleDateString(dateLocale, { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
        <button
          type="button"
          onClick={() => setThemePreference(theme === 'dark' ? 'light' : 'dark')}
          aria-label={theme === 'dark' ? t('dashboard.theme_to_light') : t('dashboard.theme_to_dark')}
          title={theme === 'dark' ? t('dashboard.theme_to_light') : t('dashboard.theme_to_dark')}
          className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-soft text-on-ink ring-1 ring-white/15 hover:ring-white/30"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
      <h1 className="font-display mt-3 text-3xl leading-tight text-on-ink sm:text-[2.6rem]">
        {firstName ? t(`dashboard.${greeting}`, { name: firstName }) : t('dashboard.title')}
      </h1>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/sessions/new" className="btn border border-accent bg-accent text-on-accent hover:brightness-95">
          <Plus size={16} /> {t('dashboard.new_session')}
        </Link>
        <Link to="/clients/new" className="btn border border-white/15 text-on-ink hover:bg-ink-soft">
          <Plus size={16} /> {t('dashboard.new_client')}
        </Link>
        <QuickClientSearch />
      </div>
    </header>
  );
}

// ---------- RICERCA CLIENTE ----------
const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Ricerca rapida dalla card di benvenuto: suggerisce i clienti mentre si scrive
 * (frecce + Invio o clic aprono la scheda). Invio senza scelta apre l'elenco
 * filtrato (/clients?q=), che ha già la stessa ricerca.
 */
function QuickClientSearch() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: clients } = useClients();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const needle = norm(q.trim());
  const matches = useMemo(() => (needle ? (clients ?? []).filter((c) => norm(c.name).includes(needle)) : []), [clients, needle]);
  const shown = matches.slice(0, 6);

  const go = (path: string) => { setQ(''); setOpen(false); setActive(-1); navigate(path); };
  const submit = () => {
    if (active >= 0 && shown[active]) go(`/clients/${shown[active].slug}`);
    else if (matches.length === 1) go(`/clients/${matches[0].slug}`);
    else go(`/clients${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
  };

  return (
    <form role="search" className="relative w-full sm:ml-auto sm:w-64" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-on-ink-muted" />
      <input
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        role="combobox"
        aria-expanded={open && needle !== ''}
        aria-controls="quick-client-results"
        aria-label={t('dashboard.search_ph')}
        placeholder={t('dashboard.search_ph')}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, shown.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, -1)); }
          else if (e.key === 'Escape') { setOpen(false); }
        }}
        className="h-11 w-full rounded-xl border border-white/15 bg-ink-soft! pr-3 pl-10 text-sm text-on-ink! placeholder:text-on-ink-muted focus:border-accent focus:ring-1 focus:ring-accent focus:outline-hidden"
      />
      {open && needle && (
        <div id="quick-client-results" role="listbox"
          className="absolute top-full right-0 left-0 z-20 mt-2 overflow-hidden rounded-2xl bg-surface text-fg shadow-panel ring-1 ring-line">
          {shown.length === 0 && <p className="px-4 py-3 text-sm text-fg-muted">{t('dashboard.search_none')}</p>}
          {shown.map((c, i) => (
            <button key={c.id} type="button" role="option" aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()} onClick={() => go(`/clients/${c.slug}`)}
              className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm ${i === active ? 'bg-surface-2' : 'hover:bg-surface-2'}`}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/30 text-xs font-bold text-fg">{c.name.charAt(0).toUpperCase()}</span>
              <span className="truncate font-semibold">{c.name}</span>
            </button>
          ))}
          {matches.length > shown.length && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={submit}
              className="w-full border-t border-line px-4 py-2.5 text-left text-xs font-semibold text-link hover:bg-surface-2">
              {t('dashboard.search_all', { count: matches.length })}
            </button>
          )}
        </div>
      )}
    </form>
  );
}

// ---------- KPI ----------
function KPIGrid({ kpi }: { kpi: DashboardSummary['kpi'] }) {
  const { t } = useTranslation();
  const topEx = kpi.topExercises[0];
  return (
    <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KPICard icon={<Users size={18} />} label={t('dashboard.kpi_active_clients')} value={String(kpi.activeClients)} hint={t('dashboard.kpi_sessions_done')} tone="blue" />
      <KPICard icon={<CalendarDays size={18} />} label={t('dashboard.kpi_sessions_30')} value={String(kpi.sessionsLast30)} hint={t('dashboard.kpi_sessions_done')} tone="green" />
      <KPICard
        icon={<TrendingUp size={18} />}
        label={t('dashboard.kpi_top_client')}
        value={kpi.topClient?.name ?? '—'}
        hint={kpi.topClient ? t('dashboard.kpi_top_client_hint', { n: kpi.topClient.sessions }) : t('dashboard.kpi_no_data')}
        tone="purple"
      />
      <KPICard
        icon={<Dumbbell size={18} />}
        label={t('dashboard.kpi_top_exercise')}
        value={topEx?.name ?? '—'}
        hint={topEx ? t('dashboard.kpi_top_exercise_hint', { n: topEx.count }) : t('dashboard.kpi_no_data')}
        tone="amber"
      />
    </section>
  );
}

function KPICard({ icon, label, value, hint, tone }: {
  icon: React.ReactNode; label: string; value: string; hint: string;
  tone: 'blue' | 'green' | 'purple' | 'amber' | 'rose';
}) {
  const tones = {
    blue: 'bg-accent/25 text-link dark:bg-accent/15',
    green: 'bg-good-bg text-good',
    purple: 'bg-surface-2 text-link',
    amber: 'bg-warn-bg text-warn',
    rose: 'bg-bad-bg text-bad',
  };
  return (
    <div className="card flex min-w-0 flex-col p-4 sm:p-5">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</span>
      <span className="eyebrow mt-5 text-fg-muted">{label}</span>
      <div className={`font-display mt-1 truncate leading-tight text-fg ${value.length <= 6 ? 'text-4xl' : 'text-xl sm:text-2xl'}`} title={value}>{value}</div>
      <div className="mt-1 text-xs text-fg-muted">{hint}</div>
    </div>
  );
}

function LoadingBanner() {
  const { t } = useTranslation();
  return (
    <div className="card flex items-center gap-2 p-5 text-sm text-fg-muted">
      <Loader2 size={16} className="animate-spin" /> {t('common.loading')}
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="bg-bad-bg border border-bad/30 rounded-xl p-4 text-sm text-bad flex items-center gap-2">
      <AlertCircle size={16} /> {message}
    </div>
  );
}
